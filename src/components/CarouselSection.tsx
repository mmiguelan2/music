import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CarouselSectionProps {
  eyebrow?: string;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

export const CarouselSection: React.FC<CarouselSectionProps> = ({
  eyebrow,
  title,
  actionLabel,
  onAction,
  children,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.72),
      behavior: "smooth",
    });
  };

  return (
    <section className="section-block">
      <div className="section-header">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2>{title}</h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {actionLabel && onAction && (
            <button type="button" className="pill-btn" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          <div className="carousel-controls">
            <button
              type="button"
              className="icon-btn"
              aria-label={`Desplazar ${title} a la izquierda`}
              onClick={() => scrollByAmount(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Desplazar ${title} a la derecha`}
              onClick={() => scrollByAmount(1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
      <div ref={trackRef} className="carousel-track">
        {children}
      </div>
    </section>
  );
};
