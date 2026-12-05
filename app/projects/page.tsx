import type { Metadata } from "next";
import Link from "next/link";
import { projects, slug } from "@/lib/content";

export const metadata: Metadata = {
  title: "Projects · Koral Kulacoglu",
  description: "Things I've built.",
};

export default function ProjectsPage() {
  return (
    <main className="mx-auto w-full max-w-[36rem] px-5 pt-10 pb-16 sm:px-8 sm:pt-14">
      <Link href="/" className="link text-muted">
        home
      </Link>
      <h1 className="mt-8 text-[2.4rem] leading-tight tracking-[-0.01em]">Projects</h1>
      <ul className="mt-6 space-y-5">
        {projects.map((p) => (
          <li key={p.name}>
            <Link href={`/projects/${slug(p.name)}`} className="link text-[1.2rem]">
              {p.name}
            </Link>
            <p className="mt-0.5 text-muted">{p.line}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
