"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * API'den veri alınamadığında gösterilen hata durumu (spec 0003 AC-5/AC-9, spec 0005 AC-5).
 * "Tekrar dene" sunucu bileşenlerini yeniden çalıştırır; sayfa yenilenmez.
 */
export function LoadError({ message, backLink = false }: { message: string; backLink?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-3">
      {backLink && (
        <Link
          href="/projeler"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Projeler
        </Link>
      )}
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <div role="alert" className="flex flex-col gap-1">
            <p className="font-medium">{message}</p>
            <p className="text-sm text-muted-foreground">Sunucuya şu anda ulaşılamıyor. Biraz sonra tekrar deneyin.</p>
          </div>
          <Button
            variant="outline"
            // disabled yerine aria-disabled: beklerken klavye odağı düğmede kalır (review I-1).
            aria-disabled={pending || undefined}
            className="aria-disabled:opacity-50"
            onClick={() => {
              if (pending) return;
              startTransition(() => router.refresh());
            }}
          >
            <RotateCw className={pending ? "animate-spin motion-reduce:animate-none" : undefined} aria-hidden="true" />
            {pending ? "Deneniyor…" : "Tekrar dene"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
