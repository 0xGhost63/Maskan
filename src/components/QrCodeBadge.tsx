import React from 'react';

interface QrCodeBadgeProps {
  value: string;
  size?: number;
}

export const QrCodeBadge: React.FC<QrCodeBadgeProps> = ({ value, size = 84 }) => {
  const gridSize = 11;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: boolean[] = [];
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= gridSize - 3;
      const inBottomLeft = r >= gridSize - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const localR = r >= gridSize - 3 ? r - (gridSize - 3) : r;
        const localC = c >= gridSize - 3 ? c - (gridSize - 3) : c;
        const isBorder = localR === 0 || localR === 2 || localC === 0 || localC === 2;
        const isCenter = localR === 1 && localC === 1;
        cells.push(isBorder || isCenter);
      } else {
        const bit = ((hash >>> ((r * gridSize + c) % 31)) ^ (r * 7 + c * 13)) & 1;
        cells.push(bit === 1);
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      className="rounded border border-slate-200 bg-white p-1.5"
      aria-label={`QR code for ${value}`}
    >
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % gridSize}
            y={Math.floor(idx / gridSize)}
            width={1}
            height={1}
            fill="#0f172a"
          />
        ) : null,
      )}
    </svg>
  );
};
