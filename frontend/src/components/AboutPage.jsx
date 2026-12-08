import React from 'react';
import { ShieldCheck, BookOpen, Users, Mail } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="page-container">
      <div className="about-hero">
        <h2>About Suchitra Academy &amp; Policy Assistant</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
          <strong>Suchitra Academy International School</strong> (<em>Scientia Potentia Est — Knowledge is Power</em>)
          is committed to fostering academic excellence, personal growth, and community responsibility guided by its
          core values of <strong>Respect, Integrity, Self-Discipline, and Excellence (RISE)</strong>.
        </p>
      </div>

      <div className="about-grid">
        <div className="about-card">
          <h4><BookOpen size={17} style={{ verticalAlign: 'middle', marginRight: '6px' }} /> How to Use the Assistant</h4>
          <ul>
            <li>Type or speak any question using the microphone button in simple, everyday English.</li>
            <li>Every session opens with a fresh screen, while your complete past history stays safely saved in <strong>My History</strong>.</li>
            <li>Verified answers include Policy Name, Section, and Page citations, plus one-click Copy and Audio Read-Aloud.</li>
          </ul>
        </div>

        <div className="about-card">
          <h4><Users size={17} style={{ verticalAlign: 'middle', marginRight: '6px' }} /> 3 Role-Tailored Portals</h4>
          <ul>
            <li><strong>Parent:</strong> Focused answers on attendance, absenteeism, bus safety, food &amp; hygiene, ICT rules, conduct, safety, PTM, and Sparsh support.</li>
            <li><strong>Staff:</strong> Full access to student/parent policies plus HR policies (leave, compensatory off, training, exit, and benefits).</li>
            <li><strong>Admin:</strong> Dedicated analytics dashboard, connected Parent/Staff Mail Inbox, and Policy PDF upload/re-indexing.</li>
          </ul>
        </div>

        <div className="about-card">
          <h4><Mail size={17} style={{ verticalAlign: 'middle', marginRight: '6px' }} /> Connected Mail Escalation</h4>
          <p>
            Need personal help beyond the policy handbook? Click
            <strong> &ldquo;Email academy@suchitra.in&rdquo;</strong> under any reply to send your query directly to the
            Admin Dashboard Mail Inbox and school support team.
          </p>
        </div>

        <div className="about-card">
          <h4><ShieldCheck size={17} style={{ verticalAlign: 'middle', marginRight: '6px' }} /> Hybrid Dense + BM25 &amp; Table Extraction</h4>
          <p>
            Powered by layout-aware PDF table reconstruction, dense vector embeddings, and BM25 lexical retrieval,
            delivering accurate answers across both prose rules and multi-column policy schedules.
          </p>
        </div>
      </div>
    </div>
  );
}
