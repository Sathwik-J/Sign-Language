"""
Enhanced prediction manager for ASL recognition with improved word completion and timing logic
"""
import time
from collections import defaultdict, deque
import difflib

class PredictionManager:
    def __init__(self):
        self.prediction_history = deque(maxlen=10)  # Last 10 predictions
        self.character_buffer = []
        self.completed_words = []  # Track completed words
        self.last_prediction_time = {}
        self.word_completion_delay = 2.0  # Seconds to wait before completing word
        self.duplicate_threshold = 1.5  # Seconds to prevent duplicate predictions (increased for gloss mode)
        self.confidence_threshold = 0.6
        self.min_hold_time = 0.8  # Minimum time to hold a sign
        
        # Common ASL words for better autocorrect
        self.common_words = [
            'hello', 'thank', 'you', 'please', 'sorry', 'good', 'bad', 'yes', 'no',
            'home', 'family', 'mother', 'father', 'sister', 'brother', 'friend',
            'love', 'like', 'want', 'need', 'help', 'work', 'school', 'happy',
            'sad', 'angry', 'hungry', 'thirsty', 'tired', 'sick', 'hurt', 'pain',
            'cat', 'dog', 'bird', 'house', 'car', 'book', 'water', 'food'
        ]
    
    def add_prediction(self, prediction, confidence=1.0, mode='fingerspelling', timestamp=None):
        """Add a new prediction with timing and confidence checks"""
        current_time = timestamp if timestamp is not None else time.time()
        
        # Add to history (for tracking purposes)
        self.prediction_history.append({
            'prediction': prediction,
            'confidence': confidence,
            'timestamp': current_time,
            'mode': mode
        })
        
        if mode == 'fingerspelling':
            return self._process_fingerspelling(prediction, confidence, current_time)
        else:
            # For gloss mode, still check duplicates
            if self._is_duplicate_prediction(prediction, current_time):
                return None
            return self._process_gloss(prediction, confidence, current_time)
    
    def _is_duplicate_prediction(self, prediction, current_time):
        """Check if prediction is a recent duplicate"""
        prediction_key = f"{prediction}"
        
        if prediction_key in self.last_prediction_time:
            time_diff = current_time - self.last_prediction_time[prediction_key]
            if time_diff < self.duplicate_threshold:
                return True
        
        self.last_prediction_time[prediction_key] = current_time
        return False
    
    def _process_fingerspelling(self, character, confidence, current_time):
        """Process fingerspelling with word completion logic"""
        if not character or character == '?':
            return None
            
        # Lower confidence check for testing
        if confidence < self.confidence_threshold:
            return None
            
        # Check if character should be added to buffer (only if different from last)
        if len(self.character_buffer) == 0 or self.character_buffer[-1] != character.lower():
            # Add character if it's different from last one and meets confidence threshold
            self.character_buffer.append(character.lower())
            
        # Check if we should complete the word (pause detected or buffer full)
        if self._should_complete_word(current_time):
            completed_word = self._complete_word()
            if completed_word:
                self.completed_words.append(completed_word)
                self.character_buffer = []  # Clear buffer after completion
                return completed_word
        
        return None
    
    def _should_complete_word(self, current_time):
        """Determine if current character buffer should be completed as a word"""
        if len(self.character_buffer) == 0:
            return False
            
        # Check if there's been a pause in predictions
        recent_predictions = [p for p in self.prediction_history 
                            if current_time - p['timestamp'] < 1.0]
        
        if len(recent_predictions) == 0:
            return True
            
        # Check for natural word boundaries (3+ characters and pause)
        if len(self.character_buffer) >= 3:
            relevant_timestamps = [p['timestamp'] for p in recent_predictions 
                                 if p['prediction'] in self.character_buffer]
            if relevant_timestamps:
                last_char_time = max(relevant_timestamps)
                if current_time - last_char_time > self.word_completion_delay:
                    return True
        
        # Complete if buffer is getting long
        if len(self.character_buffer) >= 8:
            return True
            
        return False
    
    def _complete_word(self):
        """Complete current character buffer into a word"""
        if len(self.character_buffer) == 0:
            return None
            
        # Join characters
        word = ''.join(self.character_buffer).lower()
        
        # Skip single characters or very short words
        if len(word) < 2:
            return None
            
        # Apply spell correction with common ASL words priority
        corrected_word = self._smart_autocorrect(word)
        
        return corrected_word.title() if corrected_word else None
    
    def _smart_autocorrect(self, word):
        """Smart autocorrect prioritizing common ASL words"""
        if not word:
            return None
            
        # Check if word is already correct
        if word in self.common_words:
            return word
            
        # Find closest match in common ASL words
        matches = difflib.get_close_matches(word, self.common_words, n=1, cutoff=0.6)
        if matches:
            return matches[0]
        
        # Fallback to general spell correction
        try:
            from autocorrect import Speller
            spell = Speller(lang="en")
            corrected = spell(word)
            
            # Only return correction if it's significantly different and reasonable
            if corrected != word and len(corrected) > 1:
                return corrected
        except:
            pass
            
        # Return original if no good correction found
        return word if len(word) > 1 else None
    
    def _process_gloss(self, sign, confidence, current_time):
        """Process full ASL signs with duplicate filtering"""
        if confidence < self.confidence_threshold:
            return None
            
        # For gloss mode, return immediately if not duplicate
        return sign
    
    def force_complete_word(self):
        """Force completion of current character buffer"""
        if len(self.character_buffer) > 0:
            word = self._complete_word()
            self.character_buffer = []
            return word
        return None
    
    def clear_buffer(self):
        """Clear all buffers"""
        self.character_buffer = []
        self.prediction_history.clear()
        self.last_prediction_time = {}
    
    def get_current_buffer_preview(self):
        """Get preview of current character buffer"""
        return ''.join(self.character_buffer).upper() if self.character_buffer else ""
    
    def get_word_buffer(self):
        """Get current word buffer as list"""
        return self.completed_words
    
    def process_prediction(self, prediction, timestamp, confidence=1.0):
        """Process a new prediction (alias for add_prediction)"""
        return self.add_prediction(prediction, confidence, timestamp=timestamp)
    
    def check_word_completion(self, current_time, force=False):
        """Check if current word should be completed"""
        if force or self._should_complete_word(current_time):
            completed = self._complete_word()
            if completed:
                self.completed_words.append(completed)
                self.character_buffer = []
            return completed
        return None
    
    def apply_autocorrect(self, word):
        """Apply autocorrect to a word"""
        return self._smart_autocorrect(word)