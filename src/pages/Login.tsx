import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

const Login = () => {
    const { isGuest, loginAsGuest } = useAuth();
    const navigate = useNavigate();

    if (isGuest) {
        navigate('/');
        return null;
    }

    const handleGuestLogin = () => {
        loginAsGuest();
        navigate('/');
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle className="text-2xl">Rubricmaker</CardTitle>
                    <CardDescription>
                        This app runs locally. No account is required.
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                    All rubrics and grades are stored on your local machine via the Express server.
                </CardContent>
                <CardFooter>
                    <Button className="w-full" onClick={handleGuestLogin}>
                        Continue
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
};

export default Login;
