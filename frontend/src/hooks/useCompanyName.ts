import { useEffect, useState } from 'react';
import { getCompany } from '../axios/api/admin';

/** Name of the logged-in user's own company ('' until loaded). */
export const useCompanyName = (): string => {
    const [name, setName] = useState('');
    useEffect(() => {
        let active = true;
        getCompany().then((res) => { if (active) setName(res?.data?.companyName || ''); });
        return () => { active = false; };
    }, []);
    return name;
};
