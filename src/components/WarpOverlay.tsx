import { AnimatePresence, motion } from 'framer-motion';
import type { PlanetConfig } from '../data/planets';

interface WarpOverlayProps {
  divingPlanet: PlanetConfig | null;
}

export function WarpOverlay({ divingPlanet }: WarpOverlayProps) {
  return (
    <AnimatePresence>
      {divingPlanet && (
        <motion.div
          key="warp-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          {/* Radial warp flash that intensifies at end of dive */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.15, 0.92] }}
            transition={{ duration: 1.12, times: [0, 0.65, 1], ease: 'easeIn' }}
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at center, ${divingPlanet.accentColor}44 0%, rgba(3,7,18,0.92) 72%)`,
            }}
          />

          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.08, opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="holo-panel relative px-8 py-5 rounded-xl text-center"
          >
            <div className="font-mono text-xs tracking-[0.28em] text-amber-400">
              ENGAGING WARP DRIVE // {divingPlanet.sectorCode}
            </div>
            <div className="font-lcars text-4xl sm:text-5xl tracking-[0.16em] text-white mt-1">
              {divingPlanet.name}
            </div>
            <div className="font-mono text-xs tracking-[0.22em] text-sky-300 mt-1">
              DESTINATION: {divingPlanet.destinationLabel}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
