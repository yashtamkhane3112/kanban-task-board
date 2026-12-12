/** Small pure-CSS 3D cube that slowly spins. Decorative only. */
export default function CubeDecor({ className = '' }: { className?: string }) {
  return (
    <div className={`cube-scene ${className}`} aria-hidden="true">
      <div className="cube">
        <span className="face face-front" />
        <span className="face face-back" />
        <span className="face face-right" />
        <span className="face face-left" />
        <span className="face face-top" />
        <span className="face face-bottom" />
      </div>
    </div>
  );
}
