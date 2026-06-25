"""
Enhanced fingerspelling inference with improved prediction management.
This module provides better handling of character predictions and word formation.
"""
import cv2
import numpy as np
import mediapipe as mp
from scripts.utils import draw_info_text
from config.config import BLACK

# MediaPipe drawing utilities
mp_drawing = mp.solutions.drawing_utils
mp_hands = mp.solutions.hands


def get_character_prediction(image, model, data_aux):
    """Get character prediction with confidence."""
    try:
        prediction = model.predict([np.asarray(data_aux)])
        character = str(prediction[0]).title()
        
        # Handle unknown predictions
        if "unknown" in character.lower():
            return "?", 0.0
        
        # For models that return probabilities, get confidence
        if hasattr(model, 'predict_proba'):
            probabilities = model.predict_proba([np.asarray(data_aux)])
            confidence = np.max(probabilities)
        else:
            # Default confidence for deterministic predictions
            confidence = 0.8 if character != "?" else 0.1
            
        return character, confidence
    except Exception as e:
        print(f"Prediction error: {e}")
        return "?", 0.0


def recognize_fingerspelling_enhanced(
    image,
    number_mode,
    letter_model,
    number_model,
    hands,
    current_hand,
    output,
    _output,
    TIMING,
    autocorrect,
    draw_landmarks_flag,
    prediction_manager=None
):
    """
    Enhanced finger spelling recognition with improved prediction management.
    
    Args:
        image: Input image
        number_mode: Whether to recognize numbers
        letter_model: Model for letter recognition
        number_model: Model for number recognition
        hands: MediaPipe hands model
        current_hand: Previous hand count
        output: Output list (legacy - not used with prediction_manager)
        _output: Raw prediction buffer
        TIMING: Timing threshold (legacy)
        autocorrect: Whether to use autocorrect
        draw_landmarks_flag: Whether to draw hand landmarks
        prediction_manager: Enhanced prediction manager instance
    
    Returns:
        Tuple of (image, current_hand, predictions, _output)
    """
    results = hands.process(image)
    
    # Draw the hand annotations on the image
    image.flags.writeable = True
    image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
    
    multi_hand_landmarks = results.multi_hand_landmarks
    multi_handedness = results.multi_handedness
    
    predictions = []
    current_predictions = []
    
    if results.multi_hand_landmarks:
        h, w, _ = image.shape
        
        for idx in reversed(range(len(multi_hand_landmarks))):
            current_select_hand = multi_hand_landmarks[idx]
            handedness = multi_handedness[idx].classification[0].label
            
            # Get hand landmarks coordinates
            x_values = [lm.x for lm in current_select_hand.landmark]
            y_values = [lm.y for lm in current_select_hand.landmark]
            
            # Calculate bounding box
            min_x = int(min(x_values) * w)
            max_x = int(max(x_values) * w)
            min_y = int(min(y_values) * h)
            max_y = int(max(y_values) * h)
            
            # Flip left hand to right hand
            if handedness == "Left":
                x_values = list(map(lambda x: 1 - x, x_values))
                min_x -= 10
            
            # Prepare data for model
            data_aux = []
            for i in range(len(current_select_hand.landmark)):
                data_aux.append(x_values[i] - min(x_values))
                data_aux.append(y_values[i] - min(y_values))
            
            # Get prediction with confidence
            if not number_mode:
                character, confidence = get_character_prediction(image, letter_model, data_aux)
            else:
                character, confidence = get_character_prediction(image, number_model, data_aux)
            
            # Store prediction with metadata
            prediction_data = {
                'character': character,
                'confidence': confidence,
                'handedness': handedness,
                'bbox': (min_x - 20, min_y - 10, max_x + 20, max_y + 10)
            }
            current_predictions.append(prediction_data)
            
            # Draw visualization
            if draw_landmarks_flag:
                # Draw hand landmarks
                mp_drawing.draw_landmarks(
                    image,
                    current_select_hand,
                    mp_hands.HAND_CONNECTIONS,
                    mp_drawing.DrawingSpec(color=(0, 255, 255), thickness=3, circle_radius=3),
                    mp_drawing.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=2),
                )
                
                # Draw bounding box and prediction
                cv2.rectangle(
                    image, 
                    (min_x - 20, min_y - 10), 
                    (max_x + 20, max_y + 10), 
                    BLACK, 
                    4
                )
                
                # Show confidence in the display
                display_text = f"{character} ({confidence:.2f})"
                image = draw_info_text(
                    image, 
                    [min_x - 20, min_y - 10, max_x + 20, max_y + 10], 
                    display_text
                )
    
    # Handle hand state changes
    new_hand_count = len(multi_hand_landmarks) if multi_hand_landmarks else 0
    
    # Process predictions through prediction manager if available
    if prediction_manager and current_predictions:
        import time
        current_time = time.time()
        
        # Use the highest confidence prediction
        best_prediction = max(current_predictions, key=lambda x: x['confidence'])
        
        # Process through prediction manager
        processed = prediction_manager.process_prediction(
            best_prediction['character'], 
            current_time, 
            confidence=best_prediction['confidence']
        )
        
        if processed:
            predictions.append(best_prediction['character'])
    
    # Legacy output handling for backward compatibility
    elif current_predictions and not prediction_manager:
        # Old method - add to _output buffer
        for pred in current_predictions:
            _output[0].append(pred['character'])
            predictions.append(pred['character'])
    
    # Handle hand disappearance (potential word end)
    if current_hand > 0 and new_hand_count == 0 and prediction_manager:
        import time
        completed_word = prediction_manager.check_word_completion(time.time(), force=True)
        if completed_word:
            predictions.append(completed_word)
    
    return image, new_hand_count, predictions, _output