import Link from "next/link";
import { links } from "@/lib/content";
import { Puzzle } from "@/components/puzzle";

// The column is as wide as the board, which shrinks on short screens so the page fits without scrolling.
const WIDTH = "min(100%, 32rem, max(13rem, 100svh - 15.5rem))";

export default function Home() {
  return (
    <main className="flex min-h-svh items-center justify-center px-5 py-10 sm:px-8">
      <div className="mx-auto" style={{ width: WIDTH }}>
        <h1 className="text-[2.4rem] leading-none tracking-[-0.01em]">Koral Kulacoglu</h1>
        <nav className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[1.1rem] leading-normal">
          <Link href="/projects" className="link">
            projects
          </Link>
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="link">
              {l.label}
            </a>
          ))}
        </nav>

        <section className="mt-3" aria-label="Chess puzzle">
          <Puzzle />
        </section>
      </div>
    </main>
  );
}
