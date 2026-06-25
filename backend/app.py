import os
import sys
import time
import cv2
import numpy as np
import base64
import io
from flask import Flask, request, jsonify
from flask_cors import CORS
import mediapipe as mp
from autocorrect import Speller
from PIL import Image
import threading

# Add the parent directory to the Python path
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(parent_dir)

# Change to parent directory to access models
os.chdir(parent_dir)

from scripts.utils import load_model
from scripts.gloss.my_functions import *
from scripts.gloss.landmarks_extraction import load_json_file
from scripts.gloss.backbone import TFLiteModel, get_model
from scripts.inference.fingerspellinginference import recognize_fingerpellings
from scripts.inference.enhanced_fingerspelling import recognize_fingerspelling_enhanced
from scripts.inference.glossinference import getglosses
from scripts.custom_model_loader import custom_asl_model
from scripts.prediction_manager import PredictionManager
from config.config import (
    model_letter_path,
    model_number_path,
    index_map,
    gloss_models_path,
    min_tracking_confidence,
    min_detection_confidence,
    MAX_HANDS,
    SEQ_LEN,
    THRESH_HOLD,
)

app = Flask(__name__)
CORS(app)

# Initialize MediaPipe
mp_holistic = mp.solutions.holistic
mp_hands = mp.solutions.hands

# Lock to serialize MediaPipe processing (MediaPipe graphs are not fully thread-safe
# when reused across concurrent requests and expect monotonically increasing
# packet timestamps). Using a lock prevents packet timestamp mismatches.
media_lock = threading.Lock()

# Autocorrect Word
spell = Speller(lang="en")

# Load models
letter_model = load_model(model_letter_path)
number_model = load_model(model_number_path)

# Initialize custom ASL model for image uploads
print("Initializing custom ASL model for image uploads...")
# The custom_asl_model is already imported and initialized automatically
custom_model_initialized = True

# Load maps
s2p_map = {k.lower(): v for k, v in load_json_file(index_map).items()}
p2s_map = {v: k for k, v in load_json_file(index_map).items()}
decoder = lambda x: p2s_map.get(x)

# Load TFLite model
models = [get_model() for _ in gloss_models_path]
for model, path in zip(models, gloss_models_path):
    model.load_weights(path)
tflite_keras_model = TFLiteModel(islr_models=models)

# Initialize MediaPipe models globally (reuse them)
# global_holistic = mp_holistic.Holistic(
#     min_detection_confidence=0.5, 
#     min_tracking_confidence=0.5
# )
# global_hands = mp_hands.Hands(
#     min_detection_confidence=min_detection_confidence,
#     min_tracking_confidence=min_tracking_confidence,
#     max_num_hands=MAX_HANDS,
# )

# Global variables for session state
session_data = {}

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'message': 'ASL Recognition API is running'})

@app.route('/api/initialize', methods=['POST'])
def initialize_session():
    """Initialize a new session for ASL recognition"""
    session_id = request.json.get('session_id', 'default')
    session_data[session_id] = {
        'fingerspelling_mode': False,
        'number_mode': False,
        'output': [],
        '_output': [[], []],
        'current_hand': 0,
        'sequence_data': [],
        'res': [],
        'timing': 8,
        'autocorrect': True,
        'prediction_manager': PredictionManager()
    }
    return jsonify({'status': 'success', 'session_id': session_id})

@app.route('/api/recognize', methods=['POST'])
def recognize_asl():
    """Process image and return ASL recognition results"""
    try:
        data = request.json
        session_id = data.get('session_id', 'default')
        image_data = data.get('image_data')  # Base64 encoded image
        mode = data.get('mode', 'gloss')  # 'fingerspelling' or 'gloss'
        number_mode = data.get('number_mode', False)
        
        if session_id not in session_data:
            session_data[session_id] = {
                'fingerspelling_mode': False,
                'number_mode': False,
                'output': [],
                '_output': [[], []],
                'current_hand': 0,
                'sequence_data': [],
                'res': [],
                'timing': 8,
                'autocorrect': True,
                'prediction_manager': PredictionManager()
            }
        
        # Decode base64 image
        if image_data and image_data.startswith('data:image'):
            image_data = image_data.split(',')[1]
        
        image_bytes = base64.b64decode(image_data)
        image = Image.open(io.BytesIO(image_bytes))
        
        # Resize image for faster processing if it's too large
        max_size = 640  # Reduce from potentially 800x600 to max 640 pixels
        if image.width > max_size or image.height > max_size:
            image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        
        image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
        
        # Use pre-initialized MediaPipe models but protect access with a lock.
        # Models will be created lazily on first use.
        global holistic_model, hands_model
        if 'holistic_model' not in globals() or holistic_model is None:
            holistic_model = mp_holistic.Holistic(
                min_detection_confidence=0.5,
                min_tracking_confidence=0.5,
            )
        if 'hands_model' not in globals() or hands_model is None:
            hands_model = mp_hands.Hands(
                min_detection_confidence=min_detection_confidence,
                min_tracking_confidence=min_tracking_confidence,
                max_num_hands=MAX_HANDS,
            )

        holistic = holistic_model
        hands = hands_model
        
        # Process the image
        session = session_data[session_id]
        
        print(f"Backend received mode: {mode}, number_mode: {number_mode}")
        print(f"Letter model loaded: {letter_model is not None}")
        print(f"Number model loaded: {number_model is not None}")
        
        if mode == 'fingerspelling':
            print("Processing fingerspelling mode...")
            session['fingerspelling_mode'] = True

            # Serialize MediaPipe processing to avoid packet timestamp mismatches
            try:
                with media_lock:
                    # Use enhanced prediction with PredictionManager
                    image, session['current_hand'], predictions, session['_output'] = recognize_fingerspelling_enhanced(
                        image,
                        number_mode,
                        letter_model,
                        number_model,
                        hands,
                        session['current_hand'],
                        session['output'],
                        session['_output'],
                        session['timing'],
                        session['autocorrect'],
                        True,  # draw_landmarks_flag - Enable hand landmarks
                        session['prediction_manager']  # Pass prediction manager
                    )
            except Exception as mp_err:
                # If MediaPipe reports timestamp mismatches or other graph errors,
                # attempt to reinitialize the models and try once more.
                err_str = str(mp_err)
                print("MediaPipe processing error:", err_str)
                if 'Packet timestamp mismatch' in err_str or 'CalculatorGraph::Run() failed' in err_str:
                    print('Timestamp mismatch detected — reinitializing MediaPipe models')
                    try:
                        # Dispose existing models and recreate
                        try:
                            holistic_model.close()
                        except Exception:
                            pass
                        try:
                            hands_model.close()
                        except Exception:
                            pass
                        holistic_model = mp_holistic.Holistic(
                            min_detection_confidence=0.5,
                            min_tracking_confidence=0.5,
                        )
                        hands_model = mp_hands.Hands(
                            min_detection_confidence=min_detection_confidence,
                            min_tracking_confidence=min_tracking_confidence,
                            max_num_hands=MAX_HANDS,
                        )

                        with media_lock:
                            image, session['current_hand'], predictions, session['_output'] = recognize_fingerspelling_enhanced(
                                image,
                                number_mode,
                                letter_model,
                                number_model,
                                hands_model,
                                session['current_hand'],
                                session['output'],
                                session['_output'],
                                session['timing'],
                                session['autocorrect'],
                                True,
                                session['prediction_manager']
                            )
                    except Exception as retry_err:
                        print('Retry after reinit failed:', retry_err)
                        raise
            
            # Update output from prediction manager
            session['output'] = session['prediction_manager'].get_word_buffer()
            
            # Check for completed words
            current_time = time.time()
            completed_word = session['prediction_manager'].check_word_completion(current_time)
            if completed_word:
                print(f"Word completed: {completed_word}")
            
            print(f"Enhanced fingerspelling output: {session['output']}")
            print(f"Current character buffer: {session['prediction_manager'].character_buffer}")
        else:
            session['fingerspelling_mode'] = False
            try:
                with media_lock:
                    image, session['sequence_data'] = getglosses(
                        session['output'],
                        decoder,
                        tflite_keras_model,
                        session['sequence_data'],
                        holistic,
                        image,
                        session['res'],
                        True  # draw_landmarks_flag - Enable hand landmarks
                    )
            except Exception as mp_err:
                print('MediaPipe gloss processing error:', mp_err)
                # Attempt reinitialization on graph errors (same as above)
                err_str = str(mp_err)
                if 'Packet timestamp mismatch' in err_str or 'CalculatorGraph::Run() failed' in err_str:
                    print('Timestamp mismatch detected during gloss processing — reinitializing MediaPipe models')
                    try:
                        try:
                            holistic_model.close()
                        except Exception:
                            pass
                        try:
                            hands_model.close()
                        except Exception:
                            pass
                        holistic_model = mp_holistic.Holistic(
                            min_detection_confidence=0.5,
                            min_tracking_confidence=0.5,
                        )
                        hands_model = mp_hands.Hands(
                            min_detection_confidence=min_detection_confidence,
                            min_tracking_confidence=min_tracking_confidence,
                            max_num_hands=MAX_HANDS,
                        )
                        with media_lock:
                            image, session['sequence_data'] = getglosses(
                                session['output'],
                                decoder,
                                tflite_keras_model,
                                session['sequence_data'],
                                holistic_model,
                                image,
                                session['res'],
                                True
                            )
                    except Exception as retry_err:
                        print('Retry after reinit failed for gloss:', retry_err)
                        raise
        
        # Keep MediaPipe resources open for reuse (no cleanup needed)
        
        # Convert processed image back to base64 to send to frontend
        _, buffer = cv2.imencode('.jpg', image)
        processed_image_b64 = base64.b64encode(buffer).decode('utf-8')
        processed_image_data = f"data:image/jpeg;base64,{processed_image_b64}"
        
        # Return results
        return jsonify({
            'success': True,
            'predictions': session['output'][-5:] if session['output'] else [],  # Last 5 predictions
            'processed_image': processed_image_data,  # Processed image with landmarks
            'mode': mode,
            'number_mode': number_mode,
            'session_id': session_id
        })
        
    except Exception as e:
        print(f"Recognition error: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e),
            'message': str(e)
        }), 500

@app.route('/api/clear', methods=['POST'])
def clear_output():
    """Clear the output for a session"""
    session_id = request.json.get('session_id', 'default')
    if session_id in session_data:
        session_data[session_id]['output'] = []
        session_data[session_id]['_output'] = [[], []]
        session_data[session_id]['sequence_data'] = []
        session_data[session_id]['res'] = []
    return jsonify({'status': 'success'})

@app.route('/api/delete_last', methods=['POST'])
def delete_last():
    """Delete the last prediction"""
    session_id = request.json.get('session_id', 'default')
    if session_id in session_data and session_data[session_id]['output']:
        session_data[session_id]['output'].pop()
    return jsonify({'status': 'success'})

@app.route('/api/recognize_image', methods=['POST'])
def recognize_uploaded_image():
    """Process uploaded image for ASL letter recognition using custom model"""
    try:
        print("=== Custom Image Recognition Request Started ===")
        data = request.json
        session_id = data.get('session_id', 'default')
        image_data = data.get('image_data')
        
        print(f"Session ID: {session_id}")
        print(f"Image data length: {len(image_data) if image_data else 0}")
        
        if not image_data:
            raise ValueError("No image data provided")
            
        if not custom_model_initialized:
            raise ValueError("Custom ASL model not initialized. Please check the processed data folder.")
        
        # Decode base64 image
        if image_data.startswith('data:image'):
            image_data = image_data.split(',')[1]
            print("Stripped data URL prefix")
        
        try:
            image_bytes = base64.b64decode(image_data)
            print(f"Decoded image bytes: {len(image_bytes)}")
        except Exception as e:
            raise ValueError(f"Failed to decode base64 image: {str(e)}")
        
        try:
            # Load image using PIL and convert to numpy array
            pil_image = Image.open(io.BytesIO(image_bytes))
            print(f"PIL Image size: {pil_image.size}, mode: {pil_image.mode}")
            
            # Convert to RGB if necessary
            if pil_image.mode != 'RGB':
                pil_image = pil_image.convert('RGB')
            
            # Convert to OpenCV format (BGR)
            image = cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)
            print(f"OpenCV image shape: {image.shape}")
            
        except Exception as e:
            raise ValueError(f"Failed to process image: {str(e)}")
        
        print("Making prediction with custom ASL model...")
        
        # Get top predictions using custom model
        top_predictions = custom_asl_model.get_top_predictions(image, top_k=3)
        
        if not top_predictions:
            return jsonify({
                'success': False,
                'error': "No hand detected in image",
                'message': "Could not detect hand landmarks. Please ensure the image shows a clear ASL letter sign.",
                'predictions': [],
                'top_predictions': []
            })
        
        # Get the best prediction
        best_prediction, best_confidence = top_predictions[0]
        print(f"Best prediction: {best_prediction} (confidence: {best_confidence:.3f})")
        
        # Create prediction results
        predictions = [best_prediction] if best_confidence > 0.3 else []
        
        # Format top predictions for detailed results
        detailed_predictions = []
        for letter, confidence in top_predictions:
            detailed_predictions.append({
                'letter': letter,
                'confidence': float(confidence),
                'emoji': letter  # You can map to emojis here if needed
            })
        
        result = {
            'success': True,
            'predictions': predictions,
            'top_predictions': detailed_predictions,
            'best_prediction': {
                'letter': best_prediction,
                'confidence': float(best_confidence)
            },
            'session_id': session_id,
            'model_type': 'custom'
        }
        
        print(f"Returning result: {result}")
        return jsonify(result)
        
    except Exception as e:
        import traceback
        error_traceback = traceback.format_exc()
        print(f"=== CUSTOM IMAGE RECOGNITION ERROR ===")
        print(f"Error: {str(e)}")
        print(f"Traceback:\n{error_traceback}")
        print("=====================================")
        return jsonify({
            'success': False,
            'error': str(e),
            'message': f"Custom image processing failed: {str(e)}",
            'traceback': error_traceback
        }), 500

@app.route('/api/get_vocabulary', methods=['GET'])
def get_vocabulary():
    """Get the list of available ASL signs"""
    vocabulary = list(s2p_map.keys())
    return jsonify({
        'vocabulary': vocabulary,
        'total_signs': len(vocabulary)
    })

if __name__ == '__main__':
    print("🤟 ASL Recognition Backend Server")
    print("© 2025 @G524 - Built with ❤️ for the ASL community")
    print("🚀 Starting server on http://localhost:5000")
    print("-" * 50)
    app.run(debug=False, host='0.0.0.0', port=5000, use_reloader=False)
