import type { CSSProperties } from "react";
const paths = {
  lens: <path d="M8 7H3v10h5m8-10h5v10h-5M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3" />,
  eye: (
    <>
      <path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  play: <path d="m8 5 11 7-11 7z" fill="currentColor" strokeWidth="1" />,
  camera: (
    <>
      <rect x="2.5" y="6.5" width="19" height="14" rx="3" />
      <path d="m7.5 6.5 1.6-3h5.8l1.6 3" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  film: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="m10 9 5 3-5 3z" fill="currentColor" />
    </>
  ),
  expand: <path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5" />,
  mouse: (
    <>
      <rect x="6" y="2" width="12" height="20" rx="6" />
      <path d="M12 2v8M6 10h12" />
    </>
  ),
  pin: (
    <>
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  left: <path d="m15 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  pause: (
    <>
      <path d="M8 5v14M16 5v14" strokeWidth="4" />
    </>
  ),
  skip: (
    <>
      <path d="m5 5 10 7-10 7z" fill="currentColor" />
      <path d="M19 5v14" />
    </>
  ),
  message: <path d="M4 5h16v12H9l-5 4V5Z" />,
};
export default function Icon({
  name,
  size = 20,
  style,
}: {
  name: keyof typeof paths;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      {paths[name]}
    </svg>
  );
}
