import { getUserRole } from './auth';
import { canAccessPortal } from './portalAccess';

export interface ExpiringDocRef {
    _id: string;
    type?: 'driver' | 'vehicle' | string;
    ownerId?: string | null;
    ownerRole?: string | null;
}

const isAdmin = () => ['admin', 'superadmin'].includes(getUserRole() || '');

/** HR panel path for this user, or null when they cannot open that panel. */
export const hrBasePath = (): string | null =>
    isAdmin() ? '/admin/Management' : canAccessPortal('human_resource') ? '/Management' : null;

const fleetBasePath = (): string | null =>
    isAdmin() ? '/admin/fleetmaintenance' : canAccessPortal('fleet_maintenance') ? '/fleetmaintenance' : null;

/** Where an expiring document can be seen and renewed; null when the user has no access to it. */
export const expiringDocumentLink = (doc: ExpiringDocRef): string | null => {
    if (doc.type === 'vehicle') {
        const base = fleetBasePath();
        return base && `${base}/vehicle-documents?docId=${encodeURIComponent(doc._id)}`;
    }
    const base = hrBasePath();
    if (!base || !doc.ownerId) return base && `${base}/documents`;
    const id = encodeURIComponent(doc.ownerId);
    return doc.ownerRole === 'driver' ? `${base}/drivers?driverId=${id}` : `${base}/documents?employeeId=${id}`;
};
