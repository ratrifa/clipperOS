import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  hover?: boolean;
}

export function Card({ children, className = "", hover = false, ...props }: CardProps) {
  return (
    <div
      className={`
        bg-card border border-border rounded-2xl p-6 fx-pop
        transition-[transform,border-color,background-color,box-shadow] duration-200
        ${hover ? "fx-hover-lift hover:border-primary/50 cursor-pointer" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
