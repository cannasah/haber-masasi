"use client";
import { useState } from "react";
import { StampMark } from "./Icon";

/** public/logo.png (ya da .svg) varsa onu gösterir, yoksa varsayılan işareti. */
export default function BrandMark({ size = 36, className = "" }) {
  const [src, setSrc] = useState("/logo.png");
  if (!src) return <span className={"brand-mark " + className}><StampMark size={size} /></span>;
  return (
    <img
      className={"brand-logo " + className}
      src={src}
      alt=""
      height={size}
      style={{ height: size }}
      onError={() => setSrc(src === "/logo.png" ? "/logo.svg" : "")}
    />
  );
}
