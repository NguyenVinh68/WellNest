import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <p className="hand text-5xl">404</p>
      <p className="mt-2 text-ink-2">Trang này không có trong sổ tay.</p>
      <Link href="/" className="btn btn-primary mt-6">Về trang Hôm nay</Link>
    </div>
  );
}
