import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Upload, BarChart3, RefreshCw, CheckCircle2, Mail, Inbox } from 'lucide-react';

export default function AdminDashboard({ authHeaders }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadErr, setUploadErr] = useState('');

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/admin/analytics', { headers: authHeaders });
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to load analytics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handlePdfUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadMsg('');
    setUploadErr('');

    try {
      const formData = new FormData();
      formData.append('pdf', selectedFile);

      const res = await axios.post('/api/ingest', formData, {
        headers: {
          ...authHeaders,
          'Content-Type': 'multipart/form-data'
        }
      });
      setUploadMsg(`${res.data.message} (${res.data.fileName})`);
      setSelectedFile(null);
    } catch (err) {
      setUploadErr(err.response?.data?.error || 'PDF update failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Admin Analytics &amp; Mail Escalation Inbox</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            View all mails escalated by Parents &amp; Staff to academy@suchitra.in, track usage, and update the Policy PDF.
          </p>
        </div>
        <button type="button" className="btn-escalate" onClick={fetchAnalytics}>
          <RefreshCw size={14} /> Refresh Data
        </button>
      </div>

      {loading || !analytics ? (
        <div className="panel-card">Loading admin dashboard...</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Total Queries Asked</span>
              <h2>{analytics.summary.totalQueries}</h2>
            </div>
            <div className="stat-card">
              <span>Policy Answer Rate</span>
              <h2>{analytics.summary.answerRate}%</h2>
            </div>
            <div className="stat-card">
              <span>Mails Sent (Parent/Staff)</span>
              <h2>{analytics.summary.escalatedCount}</h2>
            </div>
            <div className="stat-card">
              <span>Registered Users</span>
              <h2>{analytics.summary.totalUsers}</h2>
            </div>
          </div>

          <div className="panel-card">
            <h3>
              <Inbox size={18} color="var(--brand-primary)" />
              Connected Mail Inbox — Mails Sent to academy@suchitra.in ({analytics.escalationMails?.length || 0})
            </h3>

            {!analytics.escalationMails || analytics.escalationMails.length === 0 ? (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No escalation emails have been sent by parents or staff yet.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Sender</th>
                      <th>Role</th>
                      <th>Query Asked</th>
                      <th>Bot Reply</th>
                      <th>User Mail Message</th>
                      <th>Reply</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.escalationMails.map((mail) => (
                      <tr key={mail._id}>
                        <td>
                          <strong>{mail.userName}</strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{mail.userEmail}</div>
                        </td>
                        <td>
                          <span className={`role-pill role-${mail.userRole}`}>{mail.userRole}</span>
                        </td>
                        <td>{mail.question}</td>
                        <td style={{ maxWidth: '240px', color: 'var(--text-secondary)' }}>{mail.answer}</td>
                        <td>
                          <strong>{mail.escalationNote || 'Requested follow-up'}</strong>
                          {mail.escalatedAt && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {new Date(mail.escalatedAt).toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td>
                          <a
                            href={`mailto:${mail.userEmail}?subject=${encodeURIComponent('Re: ' + (mail.escalationSubject || 'Suchitra Academy Query'))}`}
                            className="btn-escalate"
                            style={{ textDecoration: 'none' }}
                          >
                            <Mail size={13} /> Reply
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="admin-grid">
            <div className="panel-card">
              <h3><Upload size={18} /> Update School Policies PDF</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Upload a revised Suchitra Academy Policies PDF to immediately re-index with layout-aware table extraction &amp; dense embeddings.
              </p>

              <form onSubmit={handlePdfUpload}>
                <div className="upload-zone">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                  />
                  {selectedFile && (
                    <p style={{ marginTop: '8px', fontSize: '0.82rem', fontWeight: 600 }}>
                      Selected: {selectedFile.name}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={!selectedFile || uploading}
                >
                  {uploading ? 'Parsing Tables & Generating Embeddings...' : 'Upload & Re-Index Policy Document'}
                </button>
              </form>

              {uploadMsg && (
                <p style={{ color: '#15803d', fontSize: '0.84rem', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={15} /> {uploadMsg}
                </p>
              )}
              {uploadErr && (
                <p style={{ color: '#dc2626', fontSize: '0.84rem', marginTop: '10px' }}>
                  {uploadErr}
                </p>
              )}
            </div>

            <div className="panel-card">
              <h3><BarChart3 size={18} /> Usage by Role &amp; Top Cited Policies</h3>

              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                QUERIES BY ROLE
              </p>
              {analytics.byRole.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '14px' }}>No queries logged yet.</p>
              ) : (
                analytics.byRole.map((r) => {
                  const pct = Math.round((r.count / Math.max(analytics.summary.totalQueries, 1)) * 100);
                  return (
                    <div key={r._id} className="bar-row">
                      <div className="bar-label">
                        <strong style={{ textTransform: 'capitalize' }}>{r._id}</strong>
                        <span>{r.count} queries ({pct}%)</span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}

              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', margin: '16px 0 8px' }}>
                MOST REFERENCED POLICIES
              </p>
              {analytics.topPolicies.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No policy citations recorded yet.</p>
              ) : (
                analytics.topPolicies.map((p) => (
                  <div key={p._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', padding: '4px 0' }}>
                    <span>{p._id}</span>
                    <strong>{p.count}x</strong>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="panel-card">
            <h3>All User Queries Log</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Question</th>
                    <th>Status</th>
                    <th>Mail Sent</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.recentLogs.map((log) => (
                    <tr key={log._id}>
                      <td>{log.userName || log.userEmail}</td>
                      <td style={{ textTransform: 'capitalize' }}>{log.userRole}</td>
                      <td>{log.question}</td>
                      <td>
                        {log.answeredFromPolicy ? (
                          <span style={{ color: '#15803d', fontWeight: 600 }}>Answered</span>
                        ) : (
                          <span style={{ color: '#d97706', fontWeight: 600 }}>Out of Scope</span>
                        )}
                      </td>
                      <td>
                        {log.escalated ? (
                          <span style={{ color: '#dc2626', fontWeight: 600 }}>Yes (In Inbox)</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
