import { Bath, CookingPot, PaintRoller, Home, Layers, Hammer, LayoutGrid, type LucideProps } from "lucide-react";

const icons = { Bath, CookingPot, PaintRoller, Home, Layers, Hammer } as const;

export default function SectionIcon({ name, ...props }: { name?: string } & LucideProps) {
  const Cmp = (name && icons[name as keyof typeof icons]) || LayoutGrid;
  return <Cmp {...props} />;
}
