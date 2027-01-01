import { useMemo } from 'react';
import { Clock, Plus, Pencil, Trash2, UserPlus, Check, Settings, LucideIcon } from 'lucide-react';
import Modal from '../Modal';
import { LogEntry, TripUser } from '../../types';
import { useTripMeta } from '../../context/TripContext';

const ACTION_ICONS: Partial<Record<LogEntry['action'], LucideIcon>> = {
  create: Plus,
  update: Pencil,
  delete: Trash2,
  join: UserPlus,
  settle: Check,
  settings: Settings
};

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ActivityModal({ isOpen, onClose }: ActivityModalProps) {
  const { tripData } = useTripMeta();

  // [CORRECCIÓ DE L'ERROR]: El log.userId normalment guarda el UID de Firebase (linkedUid),
  // però el user.id és un UUID intern. Creem un mapa que busqui per tots dos per assegurar-nos
  // que sempre trobem l'usuari actualitzat per recuperar el seu nom viu.
  const userMap = useMemo(() => {
    const users = tripData?.users || [];
    return users.reduce((acc, user) => {
      acc[user.id] = user; // Indexem per ID intern
      if (user.linkedUid) {
        acc[user.linkedUid] = user; // Indexem també pel UID d'autenticació
      }
      return acc;
    }, {} as Record<string, TripUser>);
  }, [tripData?.users]);

  const sortedLogs = useMemo(() => {
    const logs = tripData?.logs || [];
    return [...logs].sort((a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [tripData?.logs]);

  const formatLogDate = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const isToday = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    const time = d.toLocaleString('ca-ES', { hour: '2-digit', minute: '2-digit' });
    const date = d.toLocaleString('ca-ES', { day: '2-digit', month: '2-digit' });
    return isToday ? time : `${date}, ${time}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Activitat">
      {sortedLogs.length === 0 ? (
        <p className="py-14 text-center text-lg">Sense activitat recent.</p>
      ) : (
        <ul className="space-y-5">
          {sortedLogs.map((log) => {
            const Icon = ACTION_ICONS[log.action] ?? Clock;

            return (
              <li key={log.id} className="flex items-start gap-3">
                <span className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-clar dark:bg-cacau-dark">
                  <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
                </span>
                <p className="min-w-0 leading-snug [overflow-wrap:anywhere]">
                  {/* El nom d'ara si encara hi és; si ha marxat del grup, el que es va desar. */}
                  <strong>{userMap[log.userId]?.name || log.userName}</strong> {log.message}
                  <time dateTime={log.timestamp} className="mt-0.5 block text-sm text-content-muted">{formatLogDate(log.timestamp)}</time>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}