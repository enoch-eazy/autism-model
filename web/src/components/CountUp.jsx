import { useCountUp, useInView } from "../lib/motion.js";

/** A number that counts up once it scrolls into view. */
export default function CountUp({ value, format }) {
  const [ref, inView] = useInView({ threshold: 0.6 });
  const current = useCountUp(value, inView);
  return (
    <span ref={ref} className="num">
      {/* Screen readers get the final value, not every animation frame. */}
      <span aria-hidden="true">{format(current)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
