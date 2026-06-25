# 🤟 Real-Time ASL Recognition Web Application

A beautiful, real-time American Sign Language (ASL) recognition web application that combines advanced AI models with a modern React frontend and Flask backend.

## 🌟 Features

- **🏠 Advanced Landing Page**: Beautiful, interactive landing page showcasing all features
- **🎥 Real-time ASL Recognition**: Live camera feed with instant sign recognition
- **🔤 Two Recognition Modes**:
  - **Full Signs (Gloss)**: Recognizes complete ASL words/phrases (250+ signs)
  - **Fingerspelling**: Recognizes individual letters (A-Z) and numbers (0-9)
- **🎨 Beautiful UI**: Professional design with dark text on light backgrounds
- **🔊 Voice Output**: Text-to-speech for recognized signs
- **💻 Web-Based**: Accessible through modern web browsers
- **⌨️ Keyboard Shortcuts**: Quick controls for better user experience
- **🎯 90% Accuracy**: Reliable ASL recognition using advanced AI models
- **✨ Smooth Animations**: Framer Motion animations for enhanced user experience
- **🧠 Smart Prediction**: Enhanced prediction management prevents repetitive outputs

## 🎨 Design Theme

- **Primary**: Dark Colors (#1a1a1a, #2c3e50)
- **Secondary**: Light Background (#F8F9FA, #FFFFFF)
- **Typography**: Times New Roman, Lucida Bright (Bold, serif fonts)
- **Style**: Professional design with clean, readable text

## 🚀 Quick Start

### Prerequisites
- Python 3.8+ with pip
- Node.js 16+ with npm
- Webcam access

### Setup Instructions

#### 1. Setup Backend (Flask API)
```bash
# Navigate to project directory
cd Real-Time-Sign-Langauge-Recognition

# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # macOS/Linux

# Install Python dependencies
pip install -r requirements.txt

# Start Flask backend
cd backend
python app.py
```

#### 2. Setup Frontend (React)
```bash
# In a new terminal, navigate to frontend
cd frontend

# Install Node.js dependencies
npm install

# Start React development server
npm run dev
```

### 3. Access the Application
- **Frontend**: http://localhost:3000 (or http://localhost:5173 with Vite)
- **Backend API**: http://localhost:5000

The application will open with an advanced landing page showcasing all features. Click "Start Recognition" to begin using the ASL recognition system.

## 🎮 How to Use

1. **Landing Page**: Visit the application to see the advanced landing page with feature showcase
2. **Start Recognition**: Click "Start Recognition" from the landing page or navigation
3. **Allow Permissions**: Grant camera access when prompted
4. **Choose Recognition Mode**:
   - **Full Signs**: For complete ASL words and phrases
   - **Letters**: For fingerspelling individual letters/numbers
5. **Begin Signing**: Position hands clearly in camera view
6. **View Results**: Recognized signs appear in real-time with smart duplicate prevention
7. **Controls**:
   - 🗑️ Clear all predictions
   - ↶ Delete last prediction  
   - 🔊 Speak individual or all predictions
   - ⚙️ Access settings panel

## ⌨️ Keyboard Shortcuts

| Key | Function | Description |
|-----|----------|-------------|
| **K** | Toggle Mode | Switch between fingerspelling and full signs |
| **L** | Letters/Numbers | Toggle between letters and numbers (fingerspelling only) |
| **V** | Clear All | Clear all predictions from display |
| **Backspace** | Delete Last | Remove the last prediction |
| **C** | Toggle Camera | Turn camera on/off |
| **S** | Settings Panel | Show/hide settings |
| **H** | Help Panel | Show/hide keyboard shortcuts |

## 📱 Supported Signs

### Full Signs Mode (250+ Signs)
- **Family**: mom, dad, brother, sister, grandma, grandpa
- **Animals**: dog, cat, bird, fish, elephant, lion  
- **Actions**: eat, drink, sleep, run, jump, dance
- **Objects**: book, car, house, tree, water, food
- **Emotions**: happy, sad, angry, excited, tired
- **And many more common ASL vocabulary!**

### Fingerspelling Mode
- **Complete alphabet**: A-Z letters
- **Numbers**: 0-9 digits
- **Automatic word completion** and spell-check

## 🏗️ Project Structure

```
Real-Time-Sign-Langauge-Recognition/
├── backend/                 # Flask API server
│   ├── app.py              # Main Flask application
│   └── requirements.txt    # Python dependencies
├── frontend/               # React frontend
│   ├── src/
│   │   ├── App.jsx         # Main React component
│   │   ├── App.css         # Sky blue theme styles
│   │   └── main.jsx        # React entry point
│   ├── package.json        # Node.js dependencies
│   └── vite.config.js      # Vite configuration
├── models/                 # Pre-trained AI models
│   ├── fingerspelling/     # Letter/number recognition models
│   └── gloss/             # Full sign recognition models
├── scripts/                # Training and utility scripts
├── config/                 # Configuration files
├── processed/             # Preprocessed data and trained models
├── venv/                  # Python virtual environment
└── requirements.txt       # Python dependencies
```

## 🔌 API Endpoints

The Flask backend provides these endpoints:

- `GET /api/health` - Health check
- `POST /api/initialize` - Initialize recognition session
- `POST /api/recognize` - Process video frame and return predictions
- `POST /api/clear` - Clear all session predictions
- `POST /api/delete_last` - Delete the last prediction
- `GET /api/get_vocabulary` - Get list of available signs

## 🎯 Tips for Best Recognition

### Fingerspelling Tips:
- Hold each letter clearly for 1-2 seconds (smart prediction prevents repetition)
- Keep hand centered in camera view
- Ensure good lighting on hands
- Use steady hand positions
- The system automatically completes words and filters duplicates

### Full Signs Tips:
- Make complete, deliberate movements
- Include facial expressions when relevant
- Allow natural pauses between signs
- Position yourself fully in camera view

## 🔧 Troubleshooting

### Common Issues

**Camera not working:**
- Check browser permissions for camera access
- Ensure no other application is using the camera
- Try refreshing the page or pressing 'C' key

**Backend connection failed:**
- Verify Flask server is running on port 5000
- Check that virtual environment is activated
- Look for error messages in the backend terminal

**Recognition not working:**
- Ensure good lighting conditions
- Keep hands clearly visible in camera frame
- Try different signs if one isn't recognized
- Check that model files exist in `models/` directory

**Performance Issues:**
- Close other applications using camera
- Ensure stable internet connection
- Try reducing browser window size

## 🛠️ Development

### Backend Development
```bash
# Activate virtual environment
venv\Scripts\activate

# Install development dependencies
pip install -r requirements.txt

# Run in debug mode
cd backend
python app.py
```

### Frontend Development
```bash
# Install and run development server
cd frontend
npm install
npm run dev
```

### Building for Production
```bash
# Build frontend
cd frontend
npm run build

# Built files will be in frontend/dist/
```

## 📊 Technical Specifications

- **Camera Resolution**: 800x600 pixels
- **Recognition Rate**: 6.7 FPS processing with optimized performance
- **Model Types**: RandomForest (fingerspelling), CNN+Transformer (gloss)
- **Hand Detection**: MediaPipe Hands/Holistic
- **Prediction Management**: Smart duplicate prevention and word completion
- **Supported Browsers**: Chrome, Firefox, Safari, Edge
- **Platforms**: Windows, macOS, Linux

## 🎨 UI Features

- **Professional Design**: Clean, readable interface with Times New Roman typography
- **Dark Text on Light Background**: High contrast for excellent readability
- **Real-time Hand Landmarks**: Cyan skeletal overlay on detected hands
- **Live Prediction Overlay**: Current predictions displayed on video
- **Smooth Animations**: Framer Motion animations for better UX
- **Smart Prediction Display**: Prevents repetitive outputs and shows word completion
- **Interactive Landing Page**: Feature showcase with statistics and testimonials
- **Status Indicators**: Connection status and recognition indicators

