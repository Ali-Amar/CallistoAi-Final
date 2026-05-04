import { motion } from 'framer-motion';

export function AnimatedGradientBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Animated Gradient Blobs */}
      <motion.div
        className="absolute w-[800px] h-[800px] rounded-full blur-3xl opacity-30"
        style={{
          background: 'radial-gradient(circle, #1e3a8a 0%, transparent 70%)',
        }}
        animate={{
          x: ['-20%', '120%'],
          y: ['0%', '100%'],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: 'easeInOut',
        }}
      />
      
      <motion.div
        className="absolute w-[600px] h-[600px] rounded-full blur-3xl opacity-25"
        style={{
          background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)',
        }}
        animate={{
          x: ['100%', '-20%'],
          y: ['100%', '0%'],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: 'easeInOut',
        }}
      />
      
      <motion.div
        className="absolute w-[700px] h-[700px] rounded-full blur-3xl opacity-20"
        style={{
          background: 'radial-gradient(circle, #9333ea 0%, transparent 70%)',
        }}
        animate={{
          x: ['50%', '0%'],
          y: ['0%', '100%'],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: 'easeInOut',
        }}
      />

      <motion.div
        className="absolute w-[500px] h-[500px] rounded-full blur-3xl opacity-15"
        style={{
          background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)',
        }}
        animate={{
          x: ['0%', '100%'],
          y: ['50%', '50%'],
        }}
        transition={{
          duration: 16,
          repeat: Infinity,
          repeatType: 'reverse',
          ease: 'easeInOut',
        }}
      />
    </div>
  );
}
