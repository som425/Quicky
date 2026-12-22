import { useEffect, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Key,
  Power,
  RefreshCw,
  ShieldCheck,
  PlugZap,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Input,
  Modal,
  LoadingSpinner,
} from '../../components/ui';
import {
  platformService,
  IntegrationStatusItem,
  ConnectionStatus,
} from '../../services/platform.service';

function statusBadge(status: ConnectionStatus) {
  switch (status) {
    case 'CONNECTED':
      return <Badge variant="success">Connected</Badge>;
    case 'PARTIALLY_CONFIGURED':
      return <Badge variant="warning">Partially Configured</Badge>;
    case 'DISCONNECTED':
      return <Badge variant="neutral">Disconnected</Badge>;
    case 'NOT_CONFIGURED':
    default:
      return <Badge variant="danger">Not Configured</Badge>;
  }
}

export default function AdminIntegrations() {
  const [items, setItems] = useState<IntegrationStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Configure / Reconnect Modal
  const [editing, setEditing] = useState<IntegrationStatusItem | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await platformService.getIntegrations();
      setItems(list);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load integration status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openConfigure = (item: IntegrationStatusItem) => {
    setEditing(item);
    setFormValues({});
    setModalError(null);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setModalError(null);
    try {
      const updated = await platformService.saveCredentials(editing.provider, formValues);
      setItems((prev) => prev.map((it) => (it.provider === updated.provider ? updated : it)));
      setEditing(null);
    } catch (err: any) {
      setModalError(err?.response?.data?.message || 'Failed to save credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (item: IntegrationStatusItem) => {
    const updated = await platformService.disconnectIntegration(item.provider);
    setItems((prev) => prev.map((it) => (it.provider === updated.provider ? updated : it)));
  };

  const handleReconnect = async (item: IntegrationStatusItem) => {
    const updated = await platformService.reconnectIntegration(item.provider);
    setItems((prev) => prev.map((it) => (it.provider === updated.provider ? updated : it)));
  };

  const connectedCount = items.filter((i) => i.connectionStatus === 'CONNECTED').length;
  const partialCount = items.filter((i) => i.connectionStatus === 'PARTIALLY_CONFIGURED').length;
  const missingCount = items.filter((i) => i.connectionStatus === 'NOT_CONFIGURED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Boxes className="w-6 h-6 text-blue-600" />
            Integrations &amp; Credentials
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time backend configuration &amp; connection status for Google services, YouTube, Zoom, Razorpay, Gemini AI, and SMTP. Secret keys and tokens are encrypted on the server and never exposed.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh Status
        </Button>
      </div>

      {/* Security Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-blue-900">
        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <strong>Zero Secret Exposure:</strong> Secret API keys, client secrets, webhook secrets, SMTP passwords, and OAuth refresh tokens are stored strictly on the backend (AES-256-GCM encrypted or via server environment variables) and are never returned to the browser. Unconfigured integrations report missing keys honestly rather than simulating active connections.
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{connectedCount}</p>
              <p className="text-xs text-slate-500">Connected &amp; Configured</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{partialCount}</p>
              <p className="text-xs text-slate-500">Partially Configured</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <XCircle className="w-5 h-5 text-red-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{missingCount}</p>
              <p className="text-xs text-slate-500">Missing Credentials</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="p-6 text-center text-xs text-red-600">{error}</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {items.map((item) => (
            <Card key={item.provider} className="flex flex-col justify-between">
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.category}
                    </span>
                    <CardTitle className="text-base mt-0.5">{item.name}</CardTitle>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {statusBadge(item.connectionStatus)}
                    <span className="text-[10px] text-slate-500">
                      Config: {item.configured ? 'Complete' : 'Incomplete'}
                    </span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  {/* Safe account info */}
                  {item.accountInfo && (
                    <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 font-mono">
                      {item.accountInfo}
                    </div>
                  )}

                  {/* Missing configuration */}
                  {item.missingConfig.length > 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1">
                      <p className="text-[11px] font-semibold text-red-800">Missing Configuration:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.missingConfig.map((key) => (
                          <span
                            key={key}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-red-200 text-red-700"
                          >
                            {key}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Capabilities */}
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                      Capabilities
                    </p>
                    <ul className="space-y-1">
                      {item.capabilities.map((cap) => (
                        <li key={cap} className="text-xs text-slate-600 flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Controls */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <Button variant="outline" size="sm" onClick={() => openConfigure(item)}>
                    <Key className="w-3.5 h-3.5 mr-1.5" />
                    {item.configured ? 'Update Credentials' : 'Configure Credentials'}
                  </Button>

                  <div className="flex items-center gap-2">
                    {item.connectionStatus === 'DISCONNECTED' && item.supportsReconnect && (
                      <Button variant="primary" size="sm" onClick={() => handleReconnect(item)}>
                        <PlugZap className="w-3.5 h-3.5 mr-1.5" />
                        Reconnect
                      </Button>
                    )}
                    {item.connectionStatus !== 'DISCONNECTED' && item.supportsDisconnect && (
                      <Button variant="ghost" size="sm" onClick={() => handleDisconnect(item)}>
                        <Power className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
                        Disconnect
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Credential Configuration Modal */}
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Configure ${editing.name}` : 'Configure'}
        size="md"
      >
        {editing && (
          <form onSubmit={handleSaveCredentials} className="space-y-4">
            <p className="text-xs text-slate-500">
              Leave any field blank to keep its existing value. Submitted values are encrypted on the backend and never sent back to the browser.
            </p>

            {editing.credentialFields.map((field) => (
              <Input
                key={field.key}
                label={field.label}
                type={field.isSecret ? 'password' : 'text'}
                placeholder={field.placeholder}
                value={formValues[field.key] || ''}
                onChange={(e) =>
                  setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
              />
            ))}

            {modalError && <p className="text-xs text-red-600">{modalError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                Save Securely
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
