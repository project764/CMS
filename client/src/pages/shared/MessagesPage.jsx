import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { communicationApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export default function MessagesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [activePeerId, setActivePeerId] = useState('');
  const [subject, setSubject] = useState('General');
  const [body, setBody] = useState('');

  const { data: msgRes, isLoading, error } = useQuery({
    queryKey: ['messages', search],
    queryFn: () => communicationApi.messages({ q: search || undefined }),
  });

  const { data: contactsRes } = useQuery({
    queryKey: ['message-contacts'],
    queryFn: communicationApi.contacts,
  });

  const sendMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return communicationApi.sendMessage({ to: activePeerId, subject, body });
    },
    onSuccess: () => {
      setBody('');
      qc.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  const messages = msgRes?.data || [];
  const contacts = contactsRes?.data || [];

  const peerMap = new Map();
  for (const m of messages) {
    const peer = String(m.from?._id) === String(user?._id) ? m.to : m.from;
    if (peer) peerMap.set(String(peer._id), peer);
  }
  for (const c of contacts) {
    if (!peerMap.has(String(c._id))) peerMap.set(String(c._id), c);
  }
  const peerList = Array.from(peerMap.values());
  const selectedPeer = peerList.find((p) => String(p._id) === String(activePeerId)) || peerList[0];

  const threadMessages = selectedPeer
    ? messages.filter(
        (m) =>
          String(m.from?._id) === String(selectedPeer._id) || String(m.to?._id) === String(selectedPeer._id)
      )
    : [];

  return (
    <div>
      <PageHeader title="Messages" subtitle="Two-pane inbox with teachers, students, and parents." />
      <ErrorAlert error={error || sendMut.error} />

      <div className="row g-3">
        <div className="col-md-4">
          <div className="hr-card p-3 h-100">
            <input
              className="form-control form-control-sm mb-3"
              placeholder="Search messages..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {isLoading ? (
              <LoadingState />
            ) : peerList.length === 0 ? (
              <EmptyState title="No contacts available" />
            ) : (
              <div className="list-group list-group-flush">
                {peerList.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    className={`list-group-item list-group-item-action ${
                      String(selectedPeer?._id) === String(p._id) ? 'active' : ''
                    }`}
                    onClick={() => setActivePeerId(p._id)}
                  >
                    <div className="fw-semibold small">{p.name}</div>
                    <small className="text-capitalize opacity-75">{p.role}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-md-8">
          <div className="hr-card p-3 d-flex flex-column" style={{ minHeight: 420 }}>
            {selectedPeer ? (
              <>
                <div className="border-bottom pb-2 mb-3">
                  <strong>{selectedPeer.name}</strong>{' '}
                  <span className="badge badge-indigo text-capitalize">{selectedPeer.role}</span>
                </div>
                <div className="flex-grow-1 overflow-auto mb-3 d-flex flex-column gap-2">
                  {threadMessages.length === 0 ? (
                    <p className="text-muted small">Start a conversation with {selectedPeer.name}.</p>
                  ) : (
                    threadMessages.map((m) => {
                      const mine = String(m.from?._id) === String(user?._id);
                      return (
                        <div
                          key={m._id}
                          className={`p-2 rounded ${mine ? 'align-self-end bg-primary text-white' : 'align-self-start border'}`}
                          style={{ maxWidth: '80%' }}
                        >
                          <div className="small fw-semibold">{m.subject}</div>
                          <div className="small">{m.body}</div>
                        </div>
                      );
                    })
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    if (!activePeerId && selectedPeer) setActivePeerId(selectedPeer._id);
                    sendMut.mutate(e);
                  }}
                  className="d-flex flex-column gap-2"
                >
                  <input
                    className="form-control form-control-sm"
                    placeholder="Subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                  <div className="input-group">
                    <input
                      className="form-control"
                      placeholder="Write a message..."
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      required
                    />
                    <button
                      type="submit"
                      className="btn btn-indigo"
                      disabled={sendMut.isPending}
                      onClick={() => {
                        if (!activePeerId && selectedPeer) setActivePeerId(selectedPeer._id);
                      }}
                    >
                      Send
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <EmptyState title="Select a contact to start messaging" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
