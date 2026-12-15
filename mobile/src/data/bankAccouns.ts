export type Account = {
    id: string;
    mark: string;
    name: string;
    color: string;
};

export const accounts: Account[] = [
    { id: 'kbank', mark: 'K+', name: 'KBank', color: '#1a9132' },
    { id: 'scb', mark: 'SCB', name: 'SCB', color: '#4e2a84' },
];