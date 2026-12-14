export function BrandEmblem({ size = 16 }: { size?: number }) {
  const height = Math.round(size * (28 / 24));
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 24 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 1.5C12 1.5 2.5 12.2 2.5 18.2C2.5 23.45 6.75 27 12 27C17.25 27 21.5 23.45 21.5 18.2C21.5 12.2 12 1.5 12 1.5Z"
        fill="#FFFFFF"
      />
      <circle cx="12" cy="18.2" r="3.2" fill="#070910" />
    </svg>
  );
}
