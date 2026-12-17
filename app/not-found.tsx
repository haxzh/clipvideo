import Link from 'next/link';
import { Scissors, ArrowLeft } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Scissors className="h-7 w-7" />
        </div>
        <p className="mt-6 font-mono text-xs font-bold uppercase tracking-widest text-primary">
          404 · Page not found
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          This cut doesn’t exist.
        </h1>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          The page you’re looking for may have moved. Head back to the splitter or explore our plans.
        </p>
        <div className="mt-8 flex gap-3">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" /> Back to Cutline
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/pricing">View Pricing</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
