import React, { createContext, useContext, useState } from 'react';

interface AuthContextType {
    session: null;
    user: null;
    isGuest: boolean;
    loading: boolean;
    signOut: () => Promise<void>;
    loginAsGuest: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [isGuest, setIsGuest] = useState(() => localStorage.getItem('guest-mode') === 'true');

    const signOut = async () => {
        setIsGuest(false);
        localStorage.removeItem('guest-mode');
    };

    const loginAsGuest = () => {
        setIsGuest(true);
        localStorage.setItem('guest-mode', 'true');
    };

    return (
        <AuthContext.Provider value={{ session: null, user: null, isGuest, loading: false, signOut, loginAsGuest }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
