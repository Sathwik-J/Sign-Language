import { AnimatePresence, motion } from 'framer-motion'
import {
    AlertCircle,
    ArrowLeft,
    Camera,
    CameraOff,
    CheckCircle,
    Hand,
    Settings,
    Trash2,
    Type,
    Undo2,
    Volume2,
    Zap
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import './App.css'
import LandingPage from './LandingPage'
import './LandingPage.css'

const API_BASE_URL = 'http://localhost:5000/api'

function App() {
  const [showLanding, setShowLanding] = useState(true)
  const [isCameraOn, setIsCameraOn] = useState(false)
  const [isRecognizing, setIsRecognizing] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [predictions, setPredictions] = useState([])
  const [liveText, setLiveText] = useState('')
  const [mode, setMode] = useState('gloss') // 'gloss' or 'fingerspelling'
  const [numberMode, setNumberMode] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const [sessionId] = useState(`session_${Date.now()}`)
  const [showSettings, setShowSettings] = useState(false)
  const [processedImage, setProcessedImage] = useState(null)
  const [settings, setSettings] = useState({
    timing: 8,
    autocorrect: true,
    confidence: 0.7
  })

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const intervalRef = useRef(null)
  const lastSeenRef = useRef({})
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false)
  const [uploadMode, setUploadMode] = useState(false)
  const [uploadedImage, setUploadedImage] = useState(null)
  const [uploadResult, setUploadResult] = useState('')
  const [uploadDetails, setUploadDetails] = useState(null)
  const [textToEmoji, setTextToEmoji] = useState('')
  const [showEmojiTranslator, setShowEmojiTranslator] = useState(false)
  const [currentPage, setCurrentPage] = useState('realtime') // 'realtime', 'upload', 'emoji'
  const [customText, setCustomText] = useState('')
  const [emojiSuggestions, setEmojiSuggestions] = useState([])

  const initializeSession = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ session_id: sessionId })
      })
      const data = await response.json()
      console.log('Session initialized:', data)
    } catch (error) {
      console.error('Failed to initialize session:', error)
    }
  }

  const checkConnection = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/health`)
      const data = await response.json()
      setIsConnected(data.status === 'healthy')
    } catch (error) {
      setIsConnected(false)
    }
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 800 },
          height: { ideal: 600 },
          facingMode: 'user'
        }
      })
      
      streamRef.current = stream
      videoRef.current.srcObject = stream
      setIsCameraOn(true)
      
      // Start recognition loop
      startRecognition()
    } catch (error) {
      console.error('Error accessing camera:', error)
      alert('Unable to access camera. Please check permissions.')
    }
  }

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setIsCameraOn(false)
    setIsRecognizing(false)
  }

  const startRecognition = () => {
    setIsRecognizing(true)
    intervalRef.current = setInterval(() => {
      captureAndRecognize()
    }, 150) // Process every 150ms (~6.7 FPS) for more responsive recognition
  }

  const captureAndRecognize = async () => {
    if (!videoRef.current || !isConnected || isProcessing) return

    try {
      setIsProcessing(true)
      const canvas = canvasRef.current
      const video = videoRef.current
      
      // Check if video is ready
      if (video.readyState !== video.HAVE_ENOUGH_DATA) {
        console.log('Video not ready yet, skipping frame')
        return
      }
      
      const ctx = canvas.getContext('2d')
      
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      
      if (canvas.width === 0 || canvas.height === 0) {
        console.log('Invalid video dimensions, skipping frame')
        return
      }
      
      ctx.drawImage(video, 0, 0)
      
      const imageData = canvas.toDataURL('image/jpeg', 0.6) // Lower quality for faster processing
      
      const requestBody = {
        session_id: sessionId,
        image_data: imageData,
        mode: mode,
        number_mode: numberMode
      }
      
      console.log('Sending API request with:', {
        mode: requestBody.mode,
        number_mode: requestBody.number_mode,
        session_id: requestBody.session_id
      })
      
      const response = await fetch(`${API_BASE_URL}/recognize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      })
      
      const data = await response.json()
      console.log('Recognition response received:', {
        success: data.success,
        hasProcessedImage: !!data.processed_image,
        predictionsCount: data.predictions?.length || 0,
        mode: data.mode
      })
      
      if (data.success) {
        // Update processed image with landmarks if available
        if (data.processed_image) {
          console.log('Setting processed image, size:', data.processed_image.length)
          setProcessedImage(data.processed_image)
        }
        
        if (data.predictions && data.predictions.length > 0) {
          const now = Date.now()
          // Convert incoming to processed texts once
          const incomingProcessed = data.predictions.map(p => processText(p, mode))
          // Time-based cooldown to avoid rapid repeats
          const cooldownMs = 1500
          const dedupedByTime = incomingProcessed.filter(text => {
            const last = lastSeenRef.current[text] || 0
            if (now - last < cooldownMs) return false
            lastSeenRef.current[text] = now
            return true
          })

          setPredictions(prev => {
            const newTexts = dedupedByTime.filter(text => !prev.some(prevPred => prevPred.text === text))
            const processedPreds = newTexts.map(text => ({
              text,
              timestamp: now,
              mode: mode
            }))
            return [...prev, ...processedPreds].slice(-10) // Keep last 10 predictions
          })

          // Update live text with the most recent processed prediction, if any survived dedupe
          if (incomingProcessed.length > 0) {
            const latestProcessed = incomingProcessed[incomingProcessed.length - 1]
            setLiveText(latestProcessed)
          }
        }
      } else {
        console.error('Recognition failed:', data.error || data.message)
      }
    } catch (error) {
      console.error('Recognition error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const clearPredictions = async () => {
    try {
      await fetch(`${API_BASE_URL}/clear`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ session_id: sessionId })
      })
      setPredictions([])
    } catch (error) {
      console.error('Failed to clear predictions:', error)
    }
  }

  const deleteLastPrediction = async () => {
    try {
      await fetch(`${API_BASE_URL}/delete_last`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ session_id: sessionId })
      })
      setPredictions(prev => prev.slice(0, -1))
    } catch (error) {
      console.error('Failed to delete last prediction:', error)
    }
  }

  const speakText = (text) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.8
      utterance.pitch = 1
      speechSynthesis.speak(utterance)
    }
  }

  const handleImageUpload = async (event) => {
    const file = event.target.files[0]
    if (!file) return

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!validTypes.includes(file.type)) {
      setUploadResult('Please upload a valid image file (JPG, PNG, WEBP)')
      return
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      setUploadResult('File size too large. Please upload an image smaller than 10MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = async (e) => {
      const imageData = e.target.result
      setUploadedImage(imageData)
      setUploadResult('Processing image...')
      setUploadDetails(null)
      
      try {
        console.log('Uploading image for recognition...')
        const response = await fetch(`${API_BASE_URL}/recognize_image`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            session_id: sessionId,
            image_data: imageData
          })
        })
        
        const data = await response.json()
        console.log('Image recognition response:', data)
        
        if (data.success) {
          if (data.best_prediction && data.best_prediction.confidence > 0.3) {
            setUploadResult(`Detected: ${data.best_prediction.letter}`)
            setUploadDetails(data)
          } else if (data.top_predictions && data.top_predictions.length > 0) {
            setUploadResult(`Low confidence: ${data.top_predictions[0].letter}`)
            setUploadDetails(data)
          } else {
            setUploadResult('No clear ASL letter detected')
            setUploadDetails(null)
          }
        } else {
          setUploadResult(data.message || data.error || 'Error processing image')
          setUploadDetails(null)
        }
      } catch (error) {
        console.error('Image upload error:', error)
        setUploadResult('Network error - please try again')
        setUploadDetails(null)
      }
    }
    reader.readAsDataURL(file)
  }

  // ASL Letter to Emoji mapping
  const letterEmojiMap = {
    'A': '🅰️', 'B': '🅱️', 'C': '©️', 'D': '🇩', 'E': '🇪', 'F': '🇫', 'G': '🇬', 'H': '🇭', 'I': '🇮', 'J': '🇯',
    'K': '🇰', 'L': '🇱', 'M': '🇲', 'N': '🇳', 'O': '⭕', 'P': '🇵', 'Q': '🇶', 'R': '🇷', 'S': '🇸', 'T': '🇹',
    'U': '🇺', 'V': '🇻', 'W': '🇼', 'X': '❌', 'Y': '🇾', 'Z': '🇿', ' ': '➖'
  }

  // Comprehensive Word to Emoji mapping
  const wordEmojiMap = {
    // Fruits 🍎
    'apple': '🍎', 'banana': '🍌', 'orange': '🍊', 'lemon': '🍋', 'watermelon': '🍉',
    'grape': '🍇', 'strawberry': '🍓', 'melon': '🍈', 'pineapple': '🍍', 'mango': '🥭',
    'peach': '🍑', 'cherry': '🍒', 'coconut': '🥥', 'kiwi': '🥝', 'tomato': '🍅',
    
    // Vegetables 🥕
    'carrot': '🥕', 'corn': '🌽', 'broccoli': '🥦', 'lettuce': '🥬', 'cucumber': '🥒',
    'pepper': '🌶️', 'potato': '🥔', 'onion': '🧅', 'garlic': '🧄', 'mushroom': '🍄',
    'avocado': '🥑', 'eggplant': '🍆', 'cabbage': '🥬',
    
    // Animals 🐶
    'dog': '🐶', 'cat': '🐱', 'mouse': '🐭', 'hamster': '🐹', 'rabbit': '�',
    'fox': '🦊', 'bear': '🐻', 'panda': '🐼', 'koala': '🐨', 'tiger': '�',
    'lion': '🦁', 'cow': '🐮', 'pig': '🐷', 'frog': '🐸', 'monkey': '�',
    'chicken': '🐔', 'penguin': '🐧', 'bird': '🐦', 'baby_chick': '�', 'duck': '🦆',
    'eagle': '🦅', 'owl': '🦉', 'bat': '🦇', 'wolf': '🐺', 'horse': '🐴',
    'unicorn': '🦄', 'bee': '🐝', 'bug': '🐛', 'butterfly': '🦋', 'snail': '🐌',
    'snake': '🐍', 'dragon': '🐉', 'turtle': '🐢', 'fish': '🐟', 'whale': '🐳',
    'dolphin': '🐬', 'shark': '🦈', 'octopus': '�', 'crab': '🦀', 'lobster': '🦞',
    'elephant': '🐘', 'rhinoceros': '🦏', 'hippopotamus': '🦛', 'giraffe': '🦒',
    'zebra': '🦓', 'deer': '🦌', 'kangaroo': '🦘', 'llama': '🦙',
    
    // Food & Drinks 🍕
    'pizza': '🍕', 'hamburger': '🍔', 'fries': '🍟', 'hotdog': '🌭', 'sandwich': '🥪',
    'taco': '🌮', 'burrito': '🌯', 'pasta': '🍝', 'ramen': '🍜', 'sushi': '🍣',
    'rice': '🍚', 'curry': '🍛', 'bread': '🍞', 'croissant': '🥐', 'bagel': '🥯',
    'pancakes': '🥞', 'waffle': '🧇', 'cheese': '🧀', 'egg': '🥚', 'bacon': '🥓',
    'steak': '🥩', 'popcorn': '🍿', 'chocolate': '🍫', 'candy': '�', 'lollipop': '🍭',
    'cookie': '🍪', 'cake': '🍰', 'pie': '🥧', 'doughnut': '�', 'ice_cream': '🍦',
    'coffee': '☕', 'tea': '🍵', 'milk': '�', 'beer': '🍺', 'wine': '🍷',
    'juice': '🧃', 'water': '💧', 'soda': '🥤', 'food': '🍽️', 'eat': '🍽️', 'drink': '🥤',
    
    // Emotions & Expressions 😀
    'happy': '😀', 'joy': '😄', 'smile': '😊', 'laugh': '😂', 'laughter': '🤣',
    'grin': '😁', 'wink': '😉', 'blush': '😊', 'love': '😍', 'kiss': '�',
    'sad': '😢', 'cry': '😭', 'angry': '😠', 'mad': '😡', 'rage': '🤬',
    'scared': '�', 'fear': '😰', 'shocked': '😱', 'surprised': '😲', 'confused': '😕',
    'worried': '😟', 'disappointed': '😞', 'tired': '😴', 'sleepy': '�', 'sick': '🤒',
    'cool': '😎', 'nerd': '🤓', 'thinking': '🤔', 'neutral': '😐', 'expressionless': '�',
    'smirk': '😏', 'unamused': '😒', 'rolling_eyes': '🙄', 'relieved': '😌',
    'crazy': '🤪', 'dizzy': '😵', 'exploding_head': '🤯', 'party': '🥳',
    
    // Gestures & Body Parts 👍
    'thumbs_up': '👍', 'thumbs_down': '👎', 'clap': '👏', 'wave': '�', 'peace': '✌️',
    'ok': '👌', 'point': '👉', 'fist': '✊', 'muscle': '💪', 'pray': '🙏',
    'high_five': '🙌', 'heart': '❤️', 'broken_heart': '💔', 'eyes': '👀', 'ear': '👂',
    'nose': '👃', 'mouth': '👄', 'tongue': '👅', 'hand': '✋', 'foot': '🦶',
    
    // Nature & Weather 🌞
    'sun': '☀️', 'moon': '🌙', 'star': '⭐', 'cloud': '☁️', 'rain': '🌧️',
    'snow': '❄️', 'fire': '🔥', 'earth': '🌍', 'tree': '🌳',
    'flower': '🌸', 'rose': '🌹', 'sunflower': '🌻', 'rainbow': '�', 'lightning': '⚡',
    'tornado': '🌪️', 'mountain': '⛰️', 'beach': '🏖️', 'ocean': '🌊', 'desert': '🏜️',
    
    // Objects & Things 📱
    'phone': '�', 'computer': '💻', 'laptop': '💻', 'keyboard': '⌨️',
    'camera': '📷', 'tv': '📺', 'radio': '📻', 'headphones': '🎧', 'microphone': '🎤',
    'book': '📚', 'pen': '✏️', 'pencil': '✏️', 'paper': '�', 'envelope': '✉️',
    'package': '📦', 'gift': '🎁', 'balloon': '🎈', 'money': '💰', 'coin': '🪙',
    'credit_card': '💳', 'key': '🔑', 'lock': '🔒', 'door': '�', 'window': '🪟',
    'car': '🚗', 'bus': '🚌', 'train': '�', 'plane': '✈️', 'ship': '🚢',
    'bike': '🚲', 'motorcycle': '🏍️', 'rocket': '🚀', 'helicopter': '🚁',
    
    // Sports & Activities ⚽
    'soccer': '⚽', 'football': '🏈', 'basketball': '🏀', 'baseball': '⚾', 'tennis': '🎾',
    'volleyball': '🏐', 'rugby': '🏉', 'golf': '⛳', 'bowling': '🎳', 'cricket': '🏏',
    'hockey': '🏒', 'ping_pong': '🏓', 'badminton': '🏸', 'boxing': '🥊', 'martial_arts': '🥋',
    'swimming': '🏊', 'surfing': '🏄', 'skiing': '🎿', 'snowboarding': '🏂', 'climbing': '🧗',
    'cycling': '�', 'running': '🏃', 'dancing': '�', 'music': '🎵', 'guitar': '🎸',
    'piano': '🎹', 'drums': '🥁', 'violin': '🎻', 'trumpet': '🎺', 'saxophone': '🎷',
    
    // Colors 🔴
    'red': '�', 'yellow': '🟡', 'green': '🟢', 'blue': '�',
    'purple': '🟣', 'brown': '🟤', 'black': '⚫', 'white': '⚪', 'pink': '🩷',
    
    // Time & Calendar 🕐
    'time': '🕐', 'clock': '⏰', 'watch': '⌚', 'calendar': '📅', 'date': '📆',
    'morning': '🌅', 'evening': '🌆', 'night': '🌃', 'midnight': '🕛',
    
    // Common expressions
    'lol': '😂', 'haha': '😂', 'wow': '😮', 'omg': '😱', 'wtf': '�',
    'awesome': '🤩', 'nice': '👍', 'great': '👍', 'perfect': '�',
    'good': '👍', 'bad': '👎', 'terrible': '�', 'amazing': '🤩', 'fantastic': '🎉',
    'congratulations': '🎉', 'celebration': '🎉', 'birthday': '🎂',
    'thank_you': '🙏', 'thanks': '🙏', 'thank': '🙏', 'sorry': '😔', 'please': '�',
    'welcome': '🤗', 'goodbye': '👋', 'hello': '👋', 'hi': '👋', 'bye': '👋',
    'yes': '✅', 'no': '❌', 'stop': '🛑', 'warning': '⚠️', 'question': '❓',
    'help': '🆘', 'go': '➡️', 'come': '👋',
    
    // Buildings & Places 🏠
    'home': '🏠', 'house': '🏡', 'building': '🏢', 'office': '🏢', 'school': '�',
    'hospital': '🏥', 'bank': '🏦', 'hotel': '🏨', 'restaurant': '🍽️', 'shop': '�',
    'work': '💼', 'family': '👨‍👩‍👧‍👦', 'mother': '👩', 'father': '👨', 'baby': '👶',
    'friend': '👫', 'beautiful': '😍', 'cold': '🥶', 'hot': '🔥'
  }

  // Get emoji suggestions based on partial word match
  const getEmojiSuggestions = (query) => {
    const lowerQuery = query.toLowerCase().trim()
    if (!lowerQuery) return []
    
    const suggestions = []
    for (const [word, emoji] of Object.entries(wordEmojiMap)) {
      if (word.includes(lowerQuery)) {
        suggestions.push({ word, emoji })
      }
    }
    
    return suggestions.slice(0, 10) // Return top 10 matches
  }

    // Enhanced emoji translation function
  const translateToEmoji = (text) => {
    const cleanText = text.toLowerCase().trim()
    
    // Check if it's a word first
    if (wordEmojiMap[cleanText]) {
      return wordEmojiMap[cleanText]
    }
    
    // Check for multiple words separated by spaces
    if (cleanText.includes(' ')) {
      const words = cleanText.split(' ')
      const emojiResult = []
      for (const word of words) {
        if (wordEmojiMap[word]) {
          emojiResult.push(wordEmojiMap[word])
        } else {
          // Convert each letter if it's not a recognized word
          emojiResult.push(word.split('').map(char => letterEmojiMap[char.toUpperCase()] || char).join(''))
        }
      }
      return emojiResult.join(' ')
    }
    
    // Fall back to letter-by-letter conversion for ASL letters
    return cleanText.split('').map(char => letterEmojiMap[char.toUpperCase()] || char).join('')
  }

  const processText = (text, currentMode) => {
    if (currentMode === 'fingerspelling') {
      // For fingerspelling, clean up and format letters
      return text.replace(/[^a-zA-Z0-9\s]/g, '').toUpperCase()
    } else {
      // For gloss mode, capitalize first letter of each word
      return text.toLowerCase().replace(/\b\w/g, l => l.toUpperCase())
    }
  }

  const handleTextToEmoji = (inputText = null) => {
    const textToTranslate = inputText || customText || predictions.map(p => p.text).join(' ')
    const emojiText = translateToEmoji(textToTranslate)
    setTextToEmoji(emojiText)
  }

  const handleCustomTextChange = (e) => {
    const text = e.target.value
    setCustomText(text)
    
    // Get suggestions for the last word being typed
    const words = text.trim().split(' ')
    const lastWord = words[words.length - 1].toLowerCase()
    
    if (lastWord.length > 0) {
      const suggestions = getEmojiSuggestions(lastWord)
      setEmojiSuggestions(suggestions)
    } else {
      setEmojiSuggestions([])
    }
  }

  const insertSuggestion = (word, emoji) => {
    const words = customText.trim().split(' ')
    words[words.length - 1] = word
    setCustomText(words.join(' ') + ' ')
    setEmojiSuggestions([])
    handleTextToEmoji(words.join(' ') + ' ')
  }

  // Initialize session
  useEffect(() => {
    initializeSession()
    checkConnection()
  }, [])

  // Keyboard event handler
  useEffect(() => {
    const handleKeyPress = (event) => {
      const key = event.key.toLowerCase()
      
      switch(key) {
        case 'k':
          // Toggle fingerspelling mode
          setMode(prevMode => {
            const newMode = prevMode === 'fingerspelling' ? 'gloss' : 'fingerspelling'
            console.log('Mode switched to:', newMode)
            return newMode
          })
          break
        case 'l':
          // Toggle number mode (only in fingerspelling)
          if (mode === 'fingerspelling') {
            setNumberMode(prev => {
              const newNumberMode = !prev
              console.log('Number mode switched to:', newNumberMode)
              return newNumberMode
            })
          }
          break
        case 'v':
          // Clear predictions
          clearPredictions()
          break
        case 'backspace':
          // Delete last prediction
          deleteLastPrediction()
          break
        case 's':
          // Toggle settings
          setShowSettings(prev => !prev)
          break
        case 'h':
          // Toggle keyboard help
          setShowKeyboardHelp(prev => !prev)
          break
        case 'c':
          // Toggle camera
          if (isCameraOn) {
            stopCamera()
          } else {
            startCamera()
          }
          break
        case '1':
          // Go to real-time page
          setCurrentPage('realtime')
          break
        case '2':
          // Go to upload page
          setCurrentPage('upload')
          break
        case '3':
          // Go to emoji page
          setCurrentPage('emoji')
          break
      }
    }

    document.addEventListener('keydown', handleKeyPress)
    return () => document.removeEventListener('keydown', handleKeyPress)
  }, [mode, isCameraOn])

  // Handle landing page navigation
  const handleGetStarted = () => {
    setShowLanding(false)
  }

  const handleBackToLanding = () => {
    setShowLanding(true)
    // Reset app state
    stopCamera()
    setPredictions([])
    setLiveText('')
  }

  // Show landing page if not started
  if (showLanding) {
    return <LandingPage onGetStarted={handleGetStarted} />
  }

  return (
    <div className="app">
      {/* Back to Landing Button */}
      <motion.button
        className="back-to-landing"
        onClick={handleBackToLanding}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <ArrowLeft className="back-icon" />
        Back to Home
      </motion.button>

      {/* Header */}
      <motion.header 
        className="header"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="header-content">
          <motion.div 
            className="logo"
            whileHover={{ scale: 1.05 }}
          >
            <Hand className="logo-icon" />
            <h1 className="gradient-text">ASL Recognition</h1>
          </motion.div>
          
          <div className="header-nav">
            <nav className="nav-buttons">
              <button 
                className={`nav-btn ${currentPage === 'realtime' ? 'active' : ''}`}
                onClick={() => setCurrentPage('realtime')}
              >
                🎥 Real-time
              </button>
              <button 
                className={`nav-btn ${currentPage === 'upload' ? 'active' : ''}`}
                onClick={() => setCurrentPage('upload')}
              >
                📤 Upload
              </button>
              <button 
                className={`nav-btn ${currentPage === 'emoji' ? 'active' : ''}`}
                onClick={() => setCurrentPage('emoji')}
              >
                😊 Emoji
              </button>
            </nav>
            
            <div className="connection-status">
              {isConnected ? (
                <motion.div 
                  className="status connected"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <CheckCircle className="status-icon" />
                  <span>Connected</span>
                </motion.div>
              ) : (
                <motion.div 
                  className="status disconnected"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <AlertCircle className="status-icon" />
                  <span>Disconnected</span>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </motion.header>

      {/* Main Content */}
      <main className="main-content">
        {/* Real-time Recognition Page */}
        {currentPage === 'realtime' && (
          <div className="page realtime-page">
            <div className="page-grid">
              {/* Camera Section */}
              <motion.section 
                className="camera-section"
                initial={{ opacity: 0, x: -50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
              >
                <div className="camera-container">
                  <div className="camera-header">
                    <h2>Real-time Recognition</h2>
                    <div className="camera-controls">
                      <motion.button
                        className={`control-btn ${isCameraOn ? 'active' : ''}`}
                        onClick={isCameraOn ? stopCamera : startCamera}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        {isCameraOn ? <CameraOff /> : <Camera />}
                        {isCameraOn ? 'Stop' : 'Start'} Camera
                      </motion.button>
                      
                      <motion.button
                        className="control-btn settings"
                        onClick={() => setShowSettings(!showSettings)}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Settings />
                      </motion.button>
                      
                      <motion.button
                        className="control-btn help"
                        onClick={() => setShowKeyboardHelp(!showKeyboardHelp)}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        title="Keyboard shortcuts"
                      >
                        ?
                      </motion.button>
                    </div>
                  </div>

                  <div className="video-container">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`video-feed ${isCameraOn ? 'active' : ''}`}
                    />
                    
                    {/* Display processed image with landmarks - overlay on top */}
                    {processedImage && isRecognizing && (
                      <img
                        src={processedImage}
                        alt="Processed video with landmarks"
                        className="processed-feed overlay"
                        onError={(e) => {
                          console.error('Failed to load processed image:', e)
                          setProcessedImage(null)
                        }}
                      />
                    )}
                    
                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                    
                    {!isCameraOn && (
                      <div className="camera-placeholder">
                        <Camera className="placeholder-icon" />
                        <p>Camera is off</p>
                        <p className="placeholder-subtitle">Click "Start Camera" to begin recognition</p>
                      </div>
                    )}
                    
                    {isRecognizing && (
                      <div className="recognition-indicator">
                        <div className="pulse-dot"></div>
                        <span>Recognizing...</span>
                      </div>
                    )}
                    
                    {/* Current mode indicator - always visible */}
                    {isCameraOn && (
                      <div className="current-mode-overlay">
                        <div className="mode-display">
                          <span className="mode-label">Mode:</span>
                          <span className="mode-value">
                            {mode === 'fingerspelling' ? (numberMode ? 'Numbers' : 'Letters') : 'Full Signs'}
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {/* Live prediction overlay */}
                    {liveText && isRecognizing && (
                      <div className="live-prediction-overlay">
                        <div className="prediction-box">
                          <span className="live-text">{liveText}</span>
                          <span className="mode-indicator">{mode === 'fingerspelling' ? (numberMode ? 'Numbers' : 'Letters') : 'Signs'}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Settings Panel */}
                  <AnimatePresence>
                    {showSettings && (
                      <motion.div
                        className="settings-panel"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <h3>Settings</h3>
                        <div className="setting-group">
                          <label>Recognition Mode</label>
                          <div className="mode-buttons">
                            <button
                              className={`mode-btn ${mode === 'gloss' ? 'active' : ''}`}
                              onClick={() => setMode('gloss')}
                            >
                              <Hand />
                              Full Signs
                            </button>
                            <button
                              className={`mode-btn ${mode === 'fingerspelling' ? 'active' : ''}`}
                              onClick={() => setMode('fingerspelling')}
                            >
                              <Type />
                              Letters
                            </button>
                          </div>
                        </div>
                        
                        {mode === 'fingerspelling' && (
                          <div className="setting-group">
                            <label>Number Mode</label>
                            <button
                              className={`toggle-btn ${numberMode ? 'active' : ''}`}
                              onClick={() => setNumberMode(!numberMode)}
                            >
                              {numberMode ? 'Numbers' : 'Letters'}
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Keyboard Help Panel */}
                  <AnimatePresence>
                    {showKeyboardHelp && (
                      <motion.div
                        className="keyboard-help-panel"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <h3>Keyboard Shortcuts</h3>
                        <div className="shortcuts-grid">
                          <div className="shortcut-item">
                            <kbd>K</kbd>
                            <span>Toggle fingerspelling mode</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>L</kbd>
                            <span>Toggle letters/numbers (fingerspelling only)</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>V</kbd>
                            <span>Clear all predictions</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>Backspace</kbd>
                            <span>Delete last prediction</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>C</kbd>
                            <span>Toggle camera on/off</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>S</kbd>
                            <span>Toggle settings panel</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>H</kbd>
                            <span>Toggle this help panel</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>1</kbd>
                            <span>Go to Real-time page</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>2</kbd>
                            <span>Go to Upload page</span>
                          </div>
                          <div className="shortcut-item">
                            <kbd>3</kbd>
                            <span>Go to Emoji page</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.section>

              {/* Predictions Section */}
              <motion.section 
                className="predictions-section"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <div className="predictions-container">
                  <div className="predictions-header">
                    <h2>Recognized Signs</h2>
                    <div className="predictions-controls">
                      <motion.button
                        className="control-btn delete"
                        onClick={deleteLastPrediction}
                        disabled={predictions.length === 0}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Undo2 />
                      </motion.button>
                      
                      <motion.button
                        className="control-btn clear"
                        onClick={clearPredictions}
                        disabled={predictions.length === 0}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Trash2 />
                      </motion.button>
                    </div>
                  </div>

                  <div className="predictions-list">
                    <AnimatePresence>
                      {predictions.length === 0 ? (
                        <motion.div 
                          className="empty-state"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                        >
                          <Zap className="empty-icon" />
                          <p>No signs recognized yet</p>
                          <p className="empty-subtitle">Start the camera and begin signing</p>
                        </motion.div>
                      ) : (
                        predictions.map((prediction, index) => (
                          <motion.div
                            key={`${prediction.timestamp}-${index}`}
                            className="prediction-item"
                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -20, scale: 0.9 }}
                            transition={{ duration: 0.3 }}
                            layout
                          >
                            <div className="prediction-content">
                              <span className="prediction-text">{prediction.text}</span>
                              <span className="prediction-mode">{prediction.mode}</span>
                            </div>
                            <button
                              className="speak-btn"
                              onClick={() => speakText(prediction.text)}
                              title="Speak text"
                            >
                              <Volume2 />
                            </button>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Full Text Output */}
                  {predictions.length > 0 && (
                    <motion.div 
                      className="full-text-output"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <h3>Complete Text</h3>
                      <div className="text-display">
                        {predictions.map(p => p.text).join(' ')}
                      </div>
                      <button
                        className="speak-all-btn"
                        onClick={() => speakText(predictions.map(p => p.text).join(' '))}
                      >
                        <Volume2 />
                        Speak All
                      </button>
                    </motion.div>
                  )}
                </div>
              </motion.section>
            </div>
          </div>
        )}

        {/* Image Upload Page */}
        {currentPage === 'upload' && (
          <div className="page upload-page">
            <motion.div 
              className="page-content"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1>📸 Image Recognition</h1>
              <p>Upload an image to recognize ASL letters using your custom trained model</p>
              
              <div className="upload-tips">
                <h4>💡 Tips for Best Results</h4>
                <ul>
                  <li>Clear hand gesture against plain background</li>
                  <li>Good lighting conditions</li>
                  <li>Hand should fill most of the frame</li>
                  <li>Avoid shadows on the hand</li>
                  <li>Use JPG, PNG, or WEBP format</li>
                </ul>
              </div>
              
              <div className="upload-area">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="file-input"
                  id="imageUpload"
                />
                <label htmlFor="imageUpload" className="upload-label">
                  <div className="upload-content">
                    {uploadedImage ? (
                      <img src={uploadedImage} alt="Uploaded" className="uploaded-image" />
                    ) : (
                      <>
                        <div className="upload-icon">📷</div>
                        <p>Click to upload an image</p>
                        <p className="upload-subtitle">Support JPG, PNG formats</p>
                      </>
                    )}
                  </div>
                </label>
              </div>
              
              {uploadResult && (
                <motion.div 
                  className="upload-result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h3>🎯 Recognition Results</h3>
                  
                  {uploadDetails && uploadDetails.best_prediction ? (
                    <div className="prediction-details">
                      <div className="best-prediction">
                        <div className="prediction-letter">
                          {letterEmojiMap[uploadDetails.best_prediction.letter] || uploadDetails.best_prediction.letter}
                        </div>
                        <div className="prediction-info">
                          <div className="letter-name">{uploadDetails.best_prediction.letter}</div>
                          <div className="confidence-score">
                            Confidence: {(uploadDetails.best_prediction.confidence * 100).toFixed(1)}%
                          </div>
                        </div>
                      </div>
                      
                      {uploadDetails.top_predictions && uploadDetails.top_predictions.length > 1 && (
                        <div className="top-predictions">
                          <h4>📊 Top 3 Predictions</h4>
                          {uploadDetails.top_predictions.map((pred, index) => (
                            <div key={index} className={`prediction-item ${index === 0 ? 'best' : ''}`}>
                              <span className="prediction-emoji">
                                {letterEmojiMap[pred.letter] || pred.letter}
                              </span>
                              <span className="prediction-letter">{pred.letter}</span>
                              <span className="prediction-confidence">
                                {(pred.confidence * 100).toFixed(1)}%
                              </span>
                              <div className="confidence-bar">
                                <div 
                                  className="confidence-fill" 
                                  style={{width: `${pred.confidence * 100}%`}}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      
                      <div className="action-buttons">
                        <button
                          className="speak-btn"
                          onClick={() => speakText(uploadDetails.best_prediction.letter)}
                        >
                          <Volume2 /> Speak Letter
                        </button>
                        
                        <button
                          className="control-btn"
                          onClick={() => {
                            const letter = uploadDetails.best_prediction.letter
                            setCustomText(prev => prev + letter)
                            handleTextToEmoji(customText + letter)
                          }}
                        >
                          ➕ Add to Emoji Text
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="simple-result">
                      <div className="result-text">{uploadResult}</div>
                      {!uploadResult.includes('Error') && !uploadResult.includes('Processing') && (
                        <button
                          className="speak-btn"
                          onClick={() => speakText(uploadResult)}
                        >
                          <Volume2 /> Speak
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          </div>
        )}

        {/* Emoji Translation Page */}
        {currentPage === 'emoji' && (
          <div className="page emoji-page">
            <motion.div 
              className="page-content"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1>Emoji Translator</h1>
              <p>Convert text to emojis</p>
              
              <div className="emoji-content">
                <div className="input-section">
                  <h3>Enter Text:</h3>
                  <textarea
                    className="text-input"
                    placeholder="Type your text here or use recognized text..."
                    value={customText}
                    onChange={handleCustomTextChange}
                    rows={4}
                  />
                  
                  {/* Emoji Suggestions */}
                  {emojiSuggestions.length > 0 && (
                    <div className="emoji-suggestions">
                      <div className="suggestions-header">Suggestions:</div>
                      <div className="suggestions-list">
                        {emojiSuggestions.map(({ word, emoji }, index) => (
                          <button
                            key={index}
                            className="suggestion-item"
                            onClick={() => insertSuggestion(word, emoji)}
                          >
                            <span className="suggestion-emoji">{emoji}</span>
                            <span className="suggestion-word">{word}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="input-buttons">
                    <button
                      className="control-btn"
                      onClick={() => setCustomText(predictions.map(p => p.text).join(' '))}
                      disabled={predictions.length === 0}
                    >
                      � Use Recognized Text
                    </button>
                    <button
                      className="control-btn"
                      onClick={() => handleTextToEmoji(customText)}
                    >
                      🔄 Translate to Emojis
                    </button>
                  </div>
                </div>
                
                <div className="emoji-result">
                  <h3>Emoji Translation:</h3>
                  <div className="emoji-box">
                    {textToEmoji || 'Enter text and click translate to see emojis'}
                  </div>
                  <button
                    className="speak-btn"
                    onClick={() => speakText(customText)}
                    disabled={!customText}
                  >
                    <Volume2 /> Speak Original
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </main>

      {/* Footer */}
      <motion.footer 
        className="footer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.8 }}
      >
        <p>© 2025 ASL Recognition App. All rights reserved.</p>
          <p>
            Developed by
            <a href="https://github.com/G524_SignLang" target="_blank" rel="noopener noreferrer">@G524</a>
          </p>
      </motion.footer>
    </div>
  )
}

export default App
