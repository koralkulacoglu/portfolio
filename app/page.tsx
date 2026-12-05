import Link from "next/link";
import { links } from "@/lib/content";
import { Puzzle } from "@/components/puzzle";

export default function Home() {
  return (
    <main className="px-5 pt-10 pb-6 sm:px-8">
      <div className="mx-auto w-full max-w-[32rem] text-center">
        <h1 className="text-[2.4rem] leading-tight tracking-[-0.01em]">Koral Kulacoglu</h1>
        <nav className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[1.1rem]">
          <Link href="/projects" className="link">
            projects
          </Link>
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="link">
              {l.label}
            </a>
          ))}
        </nav>

        <section className="mt-6" aria-label="Chess puzzle">
          <Puzzle />
        </section>
      </div>
    </main>
  );
}
