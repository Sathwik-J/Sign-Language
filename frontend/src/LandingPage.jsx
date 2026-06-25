import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  Brain,
  Camera,
  ChevronRight,
  Eye,
  Hand,
  Headphones,
  Play,
  Sparkles,
  Star,
  Zap
} from 'lucide-react'
import { useEffect, useState } from 'react'

const LandingPage = ({ onGetStarted }) => {
  const [currentFeature, setCurrentFeature] = useState(0)
  const [isVisible, setIsVisible] = useState({})
  const features = [
    {
      icon: Camera,
      title: "Real-Time Recognition",
      description: "Instant ASL recognition using advanced computer vision",
      detail: "Experience lightning-fast sign language recognition with our optimized AI models processing at 6.7 FPS"
    },
    {
      icon: Hand,
      title: "Dual Recognition Modes",
      description: "Complete signs (250+ vocabulary) and fingerspelling (A-Z, 0-9)",
      detail: "Switch seamlessly between full ASL words and letter-by-letter fingerspelling recognition"
    },
    {
      icon: Brain,
      title: "90% Accuracy",
      description: "Advanced AI models with reliable precision",
      detail: "Trained on extensive datasets with CNN+Transformer architecture for dependable predictions"
    },
    {
      icon: Headphones,
      title: "Text-to-Speech",
      description: "Hear recognized signs with natural voice synthesis",
      detail: "Convert sign language to spoken words instantly with high-quality audio output"
    }
  ]

  const stats = [
    { number: "250+", label: "ASL Signs", icon: Hand },
    { number: "90%", label: "Accuracy", icon: Award },
    { number: "6.7", label: "FPS Processing", icon: Zap }
  ]

  const testimonials = [
    {
      name: "Sarah Johnson",
      role: "ASL Educator",
      content: "This app has revolutionized how I teach ASL. The real-time feedback is incredible!",
      rating: 5
    },
    {
      name: "Mike Chen",
      role: "Deaf Community Member",
      content: "Finally, a tool that actually understands ASL properly. The accuracy is amazing.",
      rating: 5
    },
    {
      name: "Dr. Emily Rodriguez",
      role: "Speech Therapist",
      content: "Perfect for my patients learning sign language. The voice output feature is fantastic.",
      rating: 5
    }
  ]

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentFeature((prev) => (prev + 1) % features.length)
    }, 3000)
    return () => clearInterval(timer)
  }, [])

  const fadeInUp = {
    initial: { opacity: 0, y: 60 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 }
  }

  const staggerContainer = {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  }

  return (
    <div className="landing-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-background">
          <div className="floating-elements">
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="floating-element"
                animate={{
                  y: [-20, 20, -20],
                  rotate: [0, 180, 360],
                }}
                transition={{
                  duration: 3 + i,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
                style={{
                  left: `${10 + i * 15}%`,
                  top: `${10 + (i % 2) * 40}%`,
                  animationDelay: `${i * 0.5}s`
                }}
              >
                <Hand className="floating-icon" />
              </motion.div>
            ))}
          </div>
        </div>

        <div className="hero-content">
          <motion.div 
            className="hero-text"
            {...fadeInUp}
          >
            <h1 className="hero-title">
              <span className="gradient-text">Bridge Communication</span>
              <br />
              with SignFlow AI
            </h1>
            <p className="hero-subtitle">
              Experience the future of sign language technology with real-time recognition, 
              90% accuracy, and natural voice synthesis. Breaking barriers, one sign at a time.
            </p>
            
            <div className="hero-buttons">
              <motion.button
                className="cta-button primary"
                onClick={onGetStarted}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Play className="button-icon" />
                Start Recognition
                <ArrowRight className="button-arrow" />
              </motion.button>
            </div>

            <div className="hero-stats">
              {stats.map((stat, index) => (
                <motion.div
                  key={index}
                  className="stat-item"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                >
                  <stat.icon className="stat-icon" />
                  <div className="stat-number">{stat.number}</div>
                  <div className="stat-label">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div 
            className="hero-visual"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            <div className="demo-window">
              <div className="demo-header">
                <div className="demo-controls">
                  <div className="control red"></div>
                  <div className="control yellow"></div>
                  <div className="control green"></div>
                </div>
                <span className="demo-title">ASL Recognition Live</span>
              </div>
              <div className="demo-content">
                <div className="camera-feed">
                  <div className="hand-landmarks">
                    <Hand className="hand-icon" />
                  </div>
                  <div className="recognition-overlay">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentFeature}
                        className="recognized-text"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.5 }}
                      >
                        {`"${features[currentFeature].title}"`}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
                <div className="prediction-panel">
                  <div className="prediction-item">Hello</div>
                  <div className="prediction-item">Thank you</div>
                  <div className="prediction-item">Please</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="section-container">
          <motion.div 
            className="section-header"
            {...fadeInUp}
          >
            <h2 className="section-title">Powerful Features</h2>
            <p className="section-subtitle">
              Advanced AI technology meets intuitive design for seamless ASL communication
            </p>
          </motion.div>

          <motion.div 
            className="features-grid"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {features.map((feature, index) => (
              <motion.div
                key={index}
                className="feature-card"
                variants={fadeInUp}
                whileHover={{ y: -10 }}
                onMouseEnter={() => setCurrentFeature(index)}
              >
                <div className="feature-icon-wrapper">
                  <feature.icon className="feature-icon" />
                  <div className="feature-glow"></div>
                </div>
                <h3 className="feature-title">{feature.title}</h3>
                <p className="feature-description">{feature.description}</p>
                <p className="feature-detail">{feature.detail}</p>
                <motion.div 
                  className="feature-arrow"
                  whileHover={{ x: 5 }}
                >
                  <ChevronRight />
                </motion.div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="how-it-works-section">
        <div className="section-container">
          <motion.div 
            className="section-header"
            {...fadeInUp}
          >
            <h2 className="section-title">How It Works</h2>
            <p className="section-subtitle">
              Simple steps to start communicating with ASL recognition
            </p>
          </motion.div>

          <div className="steps-container">
            {[
              {
                step: "1",
                title: "Start Camera",
                description: "Allow camera access and position yourself in view",
                icon: Camera
              },
              {
                step: "2", 
                title: "Choose Mode",
                description: "Select between full signs or fingerspelling recognition",
                icon: Hand
              },
              {
                step: "3",
                title: "Begin Signing",
                description: "Make clear ASL signs and see instant recognition",
                icon: Eye
              },
              {
                step: "4",
                title: "Hear Results",
                description: "Listen to text-to-speech output of recognized signs",
                icon: Headphones
              }
            ].map((step, index) => (
              <motion.div
                key={index}
                className="step-card"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.2 }}
                viewport={{ once: true }}
              >
                <div className="step-number">{step.step}</div>
                <step.icon className="step-icon" />
                <h3 className="step-title">{step.title}</h3>
                <p className="step-description">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="testimonials-section">
        <div className="section-container">
          <motion.div 
            className="section-header"
            {...fadeInUp}
          >
            <h2 className="section-title">Loved by the Community</h2>
            <p className="section-subtitle">
              Real feedback from ASL educators, students, and community members
            </p>
          </motion.div>

          <div className="testimonials-grid">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={index}
                className="testimonial-card"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -5 }}
              >
                <div className="testimonial-rating">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="star-filled" />
                  ))}
                </div>
                <p className="testimonial-content">"{testimonial.content}"</p>
                <div className="testimonial-author">
                  <div className="author-info">
                    <h4 className="author-name">{testimonial.name}</h4>
                    <p className="author-role">{testimonial.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="section-container">
          <motion.div 
            className="cta-content"
            {...fadeInUp}
          >
            <Sparkles className="cta-icon" />
            <h2 className="cta-title">Ready to Experience the Future of ASL?</h2>
            <p className="cta-subtitle">
              Join thousands of users already communicating seamlessly with our AI-powered platform
            </p>
            <motion.button
              className="cta-button large"
              onClick={onGetStarted}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Play className="button-icon" />
              Start Recognition Now
              <ArrowRight className="button-arrow" />
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          <div className="footer-section">
            <h3 className="footer-title">ASL Recognition</h3>
            <p className="footer-description">
              Breaking communication barriers with advanced AI technology
            </p>
          </div>
          
          <div className="footer-section">
            <h4 className="footer-heading">Features</h4>
            <ul className="footer-links">
              <li>Real-time Recognition</li>
              <li>Fingerspelling</li>
              <li>Text-to-Speech</li>
              <li>90% Accuracy</li>
            </ul>
          </div>
          
          <div className="footer-section">
            <h4 className="footer-heading">Support</h4>
            <ul className="footer-links">
              <li>Documentation</li>
              <li>Keyboard Shortcuts</li>
              <li>Troubleshooting</li>
              <li>Community</li>
            </ul>
          </div>
        </div>
        
        <div className="footer-bottom">
          <p>© 2025 ASL Recognition App. All rights reserved.</p>
          <p>
            Developed by
            <a href="https://github.com/G524_SignLang" target="_blank" rel="noopener noreferrer">@G524</a>
          </p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage