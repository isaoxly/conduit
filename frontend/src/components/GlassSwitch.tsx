import { motion } from "framer-motion";

interface GlassSwitchProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function GlassSwitch({ checked, label, onToggle }: GlassSwitchProps) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.94 }}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border p-[2px] transition-colors cursor-pointer ${
        checked
          ? "justify-end bg-indigo-500/90 border-indigo-300/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
          : "justify-start bg-white/[0.08] border-white/[0.14] hover:bg-white/[0.13]"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className="h-3 w-3 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
      />
    </motion.button>
  );
}
