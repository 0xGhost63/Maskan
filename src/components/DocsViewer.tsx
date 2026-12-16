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
  { id: 'readme', label: 'README.md', content: readmeMd },
  { id: 'prd', label: 'PRD.md (v2.0)', content: prdMd },
  { id: 'arch', label: 'ARCHITECTURE.md', content: archMd },
  { id: 'dfd', label: 'DATA_FLOW_DIAGRAM.md', content: dfdMd },
  { id: 'context', label: 'context.md', content: contextMd },
];

const DIAGRAMS = [
  { id: 'arch', label: 'System Architecture', src: archSvg },
  { id: 'dfd0', label: 'DFD Level 0 (Context)', src: dfd0Svg },
  { id: 'dfd1', label: 'DFD Level 1 (Main Processes)', src: dfd1Svg },
  { id: 'payment', label: 'Payment & Receipt Flow', src: dfdPaySvg },
  { id: 'devmobile', label: 'Developer & Mobile Shared Backend', src: devMobileSvg },
];

export const DocsViewer: React.FC = () => {
  const [mode, setMode] = useState<'diagrams' | 'docs'>('diagrams');
  const [activeDoc, setActiveDoc] = useState(DOCS[0].id);
  const [activeDiagram, setActiveDiagram] = useState(DIAGRAMS[0].id);

  const selectedDoc = DOCS.find((d) => d.id === activeDoc) ?? DOCS[0];
  const selectedDiagram = DIAGRAMS.find((d) => d.id === activeDiagram) ?? DIAGRAMS[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-emerald-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Maskan Repository Documentation & Architecture Diagrams
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMode('diagrams')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              mode === 'diagrams' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Network className="h-3.5 w-3.5" /> SVG Diagrams (5)
          </button>
          <button
            onClick={() => setMode('docs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              mode === 'docs' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Markdown Specs (5)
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
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="overflow-auto rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="mb-4 text-sm font-semibold text-slate-800">{selectedDiagram.label}</h3>
            <img
              src={selectedDiagram.src}
              alt={selectedDiagram.label}
              className="mx-auto max-w-full rounded border border-slate-100"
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
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
              {selectedDoc.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
