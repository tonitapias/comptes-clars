import React from 'react';
import { LogOut, ArrowRight, CheckCircle2 } from 'lucide-react';
import { User } from 'firebase/auth';
import { TripData } from '../../types';
import Avatar from '../Avatar';
import { formatDate } from '../../utils/formatters';
import { getActiveUsers } from '../../utils/participants';

interface TripCardProps {
    trip: TripData;
    currentUser: User;
    onNavigate: (id: string) => void;
    onLeave: (e: React.MouseEvent, tripId: string, internalId: string | undefined, name: string) => void;
}

export default function TripCard({ trip, currentUser, onNavigate, onLeave }: TripCardProps) {
    const currentUserInfo = trip.users?.find(u => u.linkedUid === currentUser.uid);
    const activeUsers = getActiveUsers(trip.users || []);
    const dateStr = trip.createdAt ? formatDate(trip.createdAt) : '---';
    
    return (
        <div 
            onClick={() => onNavigate(trip.id)} 
            className="group relative min-h-[11rem] flex flex-col p-6 rounded-[1.75rem] border-2 border-transparent bg-white dark:bg-cacau hover:border-cacau dark:hover:border-clar transition-colors cursor-pointer"
        >
            <h3 className="pr-8 font-display font-semibold text-xl leading-snug tracking-tight line-clamp-2 [overflow-wrap:anywhere]">{trip.name}</h3>
            <button 
                onClick={(e) => onLeave(e, trip.id, currentUserInfo?.id, trip.name)}
                className="absolute top-3.5 right-3 w-11 h-11 flex items-center justify-center rounded-full text-cacau/60 dark:text-clar/60 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-300/10 transition-colors md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                title="Sortir del viatge"
                aria-label={`Sortir de ${trip.name}`}
            >
                <LogOut size={18} />
            </button>
            <p className="mt-1.5 text-sm text-cacau/75 dark:text-clar/75">Creat el {dateStr}</p>

            {/* Participants i estat */}
            <div className="flex items-center justify-between mt-auto pt-6">
                <div className="flex -space-x-2">
                    {activeUsers.slice(0, 3).map((u, i) => (
                        <Avatar key={i} name={u.name} photoUrl={u.photoUrl} size="sm" className="dark:border-cacau" />
                    ))}
                    {activeUsers.length > 3 && (
                        <div className="w-8 h-8 rounded-full border-2 border-white dark:border-cacau bg-clar text-cacau dark:bg-cacau-dark dark:text-clar flex items-center justify-center text-xs font-bold">
                            +{activeUsers.length - 3}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    {trip.isSettled && (
                        <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={16} strokeWidth={2.5} /> Saldat
                        </span>
                    )}
                    <ArrowRight size={22} className="transition-transform group-hover:translate-x-1" />
                </div>
            </div>
        </div>
    );
}