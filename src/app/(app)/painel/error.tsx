"use client";

import { TriangleAlert } from "lucide-react";

import { StatusPanel } from "@/components/feedback/status-panel";
import { Button } from "@/components/ui/button";

export default function PainelError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <StatusPanel
      icon={TriangleAlert}
      title="Algo deu errado ao montar o painel"
      tone="danger"
      role="alert"
      actions={
        <Button variant="outline" size="sm" onClick={() => retry()}>
          Tentar novamente
        </Button>
      }
    >
      <p>O erro foi registrado no servidor. Nenhum dado parcial foi exibido.</p>
    </StatusPanel>
  );
}
