import os
import numpy as np
import cv2
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import mediapipe as mp
import joblib

class CustomASLModel:
    def __init__(self):
        """Initialize the custom ASL model loader"""
        self.model = None
        self.label_encoder = None
        self.data_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'processed')
        self.models_dir = os.path.join(self.data_dir, 'models')
        # Use the newly trained model
        self.model_path = os.path.join(self.models_dir, 'new_trained_model.h5')
        self.encoder_path = os.path.join(self.models_dir, 'label_encoder.pkl')
        self.img_size = (64, 64)
        self.num_classes = 29
        
        # Load class labels from the pre-trained model's class mapping
        self.class_labels = None
        self.class_mapping = None
        self._load_class_mapping()
        
        print(f"Custom ASL Model initialized")
        print(f"Data directory: {self.data_dir}")
        print(f"Model path: {self.model_path}")
        
    def _load_class_mapping(self):
        """Load class mapping from the pre-trained model"""
        class_mapping_path = os.path.join(self.models_dir, 'class_mapping.pkl')
        if os.path.exists(class_mapping_path):
            try:
                import pickle
                with open(class_mapping_path, 'rb') as f:
                    mapping = pickle.load(f)
                self.class_labels = mapping.get('unique_classes', [
                    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
                    'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
                    'space', 'del', 'nothing'
                ])
                self.class_mapping = mapping.get('class_map', {})
                print(f"Loaded class mapping: {len(self.class_labels)} classes")
            except Exception as e:
                print(f"Error loading class mapping: {e}")
                # Fallback to original alphabetical order 
                self.class_labels = [
                    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
                    'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
                    'del', 'nothing', 'space'
                ]
                # Set up the mapping
                self.model_output_mapping = {
                    0: 0, 1: 3, 2: 4, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 1, 9: 10,
                    10: 11, 11: 12, 12: 13, 13: 14, 14: 15, 15: 16, 16: 17, 17: 18,
                    18: 19, 19: 2, 20: 20, 21: 21, 22: 22, 23: 23, 24: 24, 25: 25,
                    26: 28, 27: 26, 28: 27
                }
        else:
            # Original alphabetical order - we'll handle the mapping in prediction
            self.class_labels = [
                'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
                'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
                'del', 'nothing', 'space'
            ]
        
        # Always set up the mapping regardless of which path we took
        # Model output index to actual class mapping (from our analysis)
        self.model_output_mapping = {
            0: 0,   # A -> A
            1: 3,   # Model 1 -> D 
            2: 4,   # Model 2 -> E
            3: 5,   # Model 3 -> F
            4: 6,   # Model 4 -> G
            5: 7,   # Model 5 -> H
            6: 8,   # Model 6 -> I
            7: 9,   # Model 7 -> J
            8: 1,   # Model 8 -> B
            9: 10,  # Model 9 -> K
            10: 11, # Model 10 -> L
            11: 12, # Model 11 -> M
            12: 13, # Model 12 -> N
            13: 14, # Model 13 -> O
            14: 15, # Model 14 -> P
            15: 16, # Model 15 -> Q
            16: 17, # Model 16 -> R
            17: 18, # Model 17 -> S
            18: 19, # Model 18 -> T
            19: 2,  # Model 19 -> C
            20: 20, # Model 20 -> U
            21: 21, # Model 21 -> V
            22: 22, # Model 22 -> W
            23: 23, # Model 23 -> X
            24: 24, # Model 24 -> Y
            25: 25, # Model 25 -> Z
            26: 28, # Model 26 -> space
            27: 26, # Model 27 -> del
            28: 27, # Model 28 -> nothing
        }
        
    def create_cnn_model(self):
        """Create CNN model architecture matching the exact pre-trained model structure"""
        model = keras.Sequential([
            # Input layer
            layers.InputLayer(input_shape=(64, 64, 1)),
            
            # First Convolutional Block
            layers.Conv2D(32, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.25),
            
            # Second Convolutional Block  
            layers.Conv2D(64, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.25),
            
            # Third Convolutional Block
            layers.Conv2D(128, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.25),
            
            # Fourth Convolutional Block  
            layers.Conv2D(256, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.25),
            
            # Global Average Pooling instead of Flatten - this gives 256 features
            layers.GlobalAveragePooling2D(),
            
            # Dense layers - 256 -> 512 -> 256 -> 29
            layers.Dense(512, activation='relu'),
            layers.BatchNormalization(),
            layers.Dropout(0.5),
            layers.Dense(256, activation='relu'),
            layers.BatchNormalization(),
            layers.Dropout(0.5),
            layers.Dense(self.num_classes, activation='softmax')
        ])
        
        # Compile model
        model.compile(
            optimizer='adam',
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        
        return model
    
    def load_training_data(self):
        """Load the preprocessed training data"""
        try:
            X_train_path = os.path.join(self.data_dir, 'X_train.npy')
            y_train_path = os.path.join(self.data_dir, 'y_train.npy')
            
            if not os.path.exists(X_train_path) or not os.path.exists(y_train_path):
                print(f"Training data not found in {self.data_dir}")
                return None, None
            
            print("Loading training data...")
            X_train = np.load(X_train_path)
            y_train = np.load(y_train_path)
            
            print(f"Loaded training data: X_train shape {X_train.shape}, y_train shape {y_train.shape}")
            print(f"Data type: {X_train.dtype}, Label range: {y_train.min()}-{y_train.max()}")
            
            # Normalize pixel values to 0-1 range
            X_train = X_train.astype('float32') / 255.0
            
            return X_train, y_train
            
        except Exception as e:
            print(f"Error loading training data: {str(e)}")
            return None, None
    
    def train_model(self, epochs=50, batch_size=32, validation_split=0.2):
        """Train the CNN model with the preprocessed data"""
        try:
            # Load training data
            X_train, y_train = self.load_training_data()
            if X_train is None or y_train is None:
                return False
            
            # Create model
            print("Creating CNN model...")
            self.model = self.create_cnn_model()
            print(self.model.summary())
            
            # Split data for validation
            X_train_split, X_val, y_train_split, y_val = train_test_split(
                X_train, y_train, test_size=validation_split, random_state=42, stratify=y_train
            )
            
            print(f"Training set: {X_train_split.shape}, Validation set: {X_val.shape}")
            
            # Define callbacks
            callbacks = [
                keras.callbacks.EarlyStopping(
                    monitor='val_accuracy',
                    patience=10,
                    restore_best_weights=True
                ),
                keras.callbacks.ReduceLROnPlateau(
                    monitor='val_loss',
                    factor=0.2,
                    patience=5,
                    min_lr=0.0001
                ),
                keras.callbacks.ModelCheckpoint(
                    self.model_path,
                    monitor='val_accuracy',
                    save_best_only=True,
                    save_weights_only=False
                )
            ]
            
            # Train model
            print("Starting training...")
            history = self.model.fit(
                X_train_split, y_train_split,
                batch_size=batch_size,
                epochs=epochs,
                validation_data=(X_val, y_val),
                callbacks=callbacks,
                verbose=1
            )
            
            # Save the trained model
            self.model.save(self.model_path)
            print(f"Model saved to {self.model_path}")
            
            # Print final metrics
            val_loss, val_accuracy = self.model.evaluate(X_val, y_val, verbose=0)
            print(f"Final validation accuracy: {val_accuracy:.4f}")
            
            return True
            
        except Exception as e:
            print(f"Error training model: {str(e)}")
            return False
    
    def load_trained_model(self):
        """Load the trained model"""
        try:
            # Create the correct CNN model architecture
            print("Creating model architecture and loading weights...")
            self.model = self.create_cnn_model()
            
            # Try to load weights from any available checkpoint
            weights_loaded = False
            weight_files = [
                os.path.join(self.models_dir, 'checkpoints', 'model_epoch25.h5'),
                os.path.join(self.models_dir, 'checkpoints', 'model_epoch20.h5'),
                os.path.join(self.models_dir, 'checkpoints', 'model_epoch15.h5'),
                os.path.join(self.models_dir, 'model_highaccuracy.h5')
            ]
            
            for weight_file in weight_files:
                if os.path.exists(weight_file):
                    try:
                        print(f"Trying to load weights from {weight_file}")
                        self.model.load_weights(weight_file)
                        weights_loaded = True
                        print(f"Successfully loaded weights from {weight_file}")
                        break
                    except Exception as e:
                        print(f"Failed to load weights from {weight_file}: {str(e)}")
                        continue
            
            if not weights_loaded:
                print("Warning: Could not load pre-trained weights. Using randomly initialized model.")
            
            print("Model loaded successfully!")
            return True
            
        except Exception as e:
            print(f"Error loading model: {str(e)}")
            return False
    
    def preprocess_for_model(self, image):
        """Preprocess image to match training data format"""
        try:
            # Convert to grayscale if needed
            if len(image.shape) == 3:
                if image.shape[2] == 3:
                    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
                elif image.shape[2] == 4:
                    gray = cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
                else:
                    gray = image[:, :, 0]
            else:
                gray = image
            
            # Resize to 64x64
            resized = cv2.resize(gray, self.img_size)
            
            # Normalize to 0-255 range
            normalized = ((resized - resized.min()) / (resized.max() - resized.min()) * 255).astype(np.uint8)
            
            # Add channel dimension
            processed = normalized.reshape(64, 64, 1)
            
            # Add batch dimension
            batch_input = np.expand_dims(processed, axis=0)
            
            # Normalize to 0-1 range for model
            model_input = batch_input.astype('float32') / 255.0
            
            return model_input
            
        except Exception as e:
            print(f"Error preprocessing image: {str(e)}")
            return None
    
    def predict(self, image):
        """Predict ASL letter from image"""
        try:
            # Ensure model is loaded
            if self.model is None:
                self.load_trained_model()
                
            if self.model is None:
                return None, 0.0
                
            # Preprocess image for model
            processed_image = self.preprocess_for_model(image)
            
            if processed_image is None:
                return None, 0.0
                
            # Make prediction based on model type
            try:
                # Try Keras model prediction
                predictions = self.model.predict(processed_image, verbose=0)
            except AttributeError:
                # Try TensorFlow SavedModel prediction
                import tensorflow as tf
                input_tensor = tf.convert_to_tensor(processed_image)
                predictions = self.model(input_tensor)
                if hasattr(predictions, 'numpy'):
                    predictions = predictions.numpy()
                else:
                    # If it's a dict-like output, try to get the main output
                    if isinstance(predictions, dict):
                        # Try common output names
                        for key in ['output', 'dense', 'predictions', 'logits']:
                            if key in predictions:
                                predictions = predictions[key].numpy()
                                break
                        else:
                            # Use the first output
                            predictions = list(predictions.values())[0].numpy()
                    
            model_predicted_class = np.argmax(predictions[0])
            confidence = float(np.max(predictions[0]))
            
            # Map model output to actual class using our mapping
            if hasattr(self, 'model_output_mapping') and model_predicted_class in self.model_output_mapping:
                actual_class_idx = self.model_output_mapping[model_predicted_class]
            else:
                actual_class_idx = model_predicted_class
            
            # Convert class index to letter
            if 0 <= actual_class_idx < len(self.class_labels):
                predicted_letter = self.class_labels[actual_class_idx]
                return predicted_letter, confidence
            
            return None, 0.0
            
        except Exception as e:
            print(f"Error in prediction: {str(e)}")
            return None, 0.0
    
    def get_top_predictions(self, image, top_k=3):
        """Get top k predictions with confidence scores"""
        try:
            # Ensure model is loaded
            if self.model is None:
                if not self.load_trained_model():
                    return []
            
            # Preprocess image for model
            processed_image = self.preprocess_for_model(image)
            if processed_image is None:
                return []
            
            # Get prediction probabilities
            predictions = self.model.predict(processed_image, verbose=0)
            probabilities = predictions[0]
            
            # Get top k predictions
            top_indices = np.argsort(probabilities)[-top_k:][::-1]
            
            results = []
            for idx in top_indices:
                if 0 <= idx < len(self.class_labels):
                    letter = self.class_labels[idx]
                    confidence = float(probabilities[idx])
                    results.append((letter, confidence))
            
            return results
            
        except Exception as e:
            print(f"Error getting top predictions: {str(e)}")
            return []

# Global instance
custom_asl_model = CustomASLModel()