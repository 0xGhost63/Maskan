import React, { useState } from 'react';
import { BookOpen, FileText, Network } from 'lucide-react';
import readmeMd from '../../README.md?raw';
import prdMd from '../../docs/PRD.md?raw';
import archMd from '../../docs/ARCHITECTURE.md?raw';
import dfdMd from '../../docs/DATA_FLOW_DIAGRAM.md?raw';
import contextMd from '../../context.md?raw';
import archSvg from '../../docs/architecture.svg';
import dfd0Svg from '../../docs/dfd_level0.svg';
import dfd1Svg from '../../docs/dfd_level1.svg';
import dfdPaySvg from '../../docs/dfd_payment.svg';
import devMobileSvg from '../../docs/developer_mobile_flow.svg';

const DOCS = [
  { id: 'readme', label: 'README', content: readmeMd },
  { id: 'prd', label: 'PRD v2.0', content: prdMd },
  { id: 'arch', label: 'Architecture', content: archMd },
  { id: 'dfd', label: 'Data Flow', content: dfdMd },
  { id: 'context', label: 'Context', content: contextMd },
];

const DIAGRAMS = [
  { id: 'arch', label: 'Architecture', src: archSvg },
  { id: 'dfd0', label: 'DFD 0', src: dfd0Svg },
  { id: 'dfd1', label: 'DFD 1', src: dfd1Svg },
  { id: 'payment', label: 'Payments', src: dfdPaySvg },
  { id: 'devmobile', label: 'Mobile API', src: devMobileSvg },
];

export const DocsViewer: React.FC = () => {
  const [mode, setMode] = useState<'diagrams' | 'docs'>('diagrams');
  const [activeDoc, setActiveDoc] = useState(DOCS[0].id);
  const [activeDiagram, setActiveDiagram] = useState(DIAGRAMS[0].id);

  const selectedDoc = DOCS.find((d) => d.id === activeDoc) ?? DOCS[0];
  const selectedDiagram = DIAGRAMS.find((d) => d.id === activeDiagram) ?? DIAGRAMS[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/90 p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-emerald-700" />
          <h2 className="text-base font-semibold text-foreground">
            Maskan Repository Documentation & Architecture Diagrams
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMode('diagrams')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              mode === 'diagrams' ? 'bg-emerald-700 text-white' : 'bg-secondary text-foreground/90'
            }`}
          >
            <Network className="h-3.5 w-3.5" /> Diagrams (5)
          </button>
          <button
            onClick={() => setMode('docs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              mode === 'docs' ? 'bg-emerald-700 text-white' : 'bg-secondary text-foreground/90'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Specs (5)
          </button>
        </div>
      </div>

      {mode === 'diagrams' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DIAGRAMS.map((d) => (
              <button
                key={d.id}
                onClick={() => setActiveDiagram(d.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeDiagram === d.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card/90 text-foreground/90 ring-1 ring-slate-200 hover:bg-muted/45'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="overflow-auto rounded-xl border border-border bg-card/90 p-6">
            <h3 className="mb-4 text-sm font-semibold text-foreground">{selectedDiagram.label}</h3>
            <img
              src={selectedDiagram.src}
              alt={selectedDiagram.label}
              className="mx-auto max-w-full rounded border border-border"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DOCS.map((d) => (
              <button
                key={d.id}
                onClick={() => setActiveDoc(d.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeDoc === d.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card/90 text-foreground/90 ring-1 ring-slate-200 hover:bg-muted/45'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-card/90 p-6">
            <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
              {selectedDoc.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
