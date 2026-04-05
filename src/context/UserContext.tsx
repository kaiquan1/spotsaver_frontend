import React, {createContext, useContext, useState, ReactNode} from 'react';

interface User {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  gender: string;
}

interface UserContextType {
  user: User | null;
  setUser: (user: User | null) => void;
}

interface UserProviderProps {
  children: ReactNode | ((props: UserContextType) => ReactNode);
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<UserProviderProps> = ({children}) => {
  const [user, setUser] = useState<User | null>(null);
  const value = {user, setUser};

  return (
    <UserContext.Provider value={value}>
      {typeof children === 'function' ? children(value) : children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}; 