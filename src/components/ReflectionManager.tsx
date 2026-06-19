import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface ReflectionManagerProps {
    rubricId: string;
}

/**
 * ReflectionManager previously managed student self-assessment sessions via
 * Supabase cloud tables (class_sessions, session_students). These tables do not
 * exist in the local SQLite database, so this feature is not available in local mode.
 *
 * To re-enable it, add session management endpoints to server/server.js and
 * the corresponding tables to server/schema.sql.
 */
export default function ReflectionManager({ rubricId: _ }: ReflectionManagerProps) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Student Sessions</CardTitle>
                <CardDescription>
                    Self-assessment sessions are not available in local mode.
                </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
                This feature requires a Supabase backend for cloud session management.
            </CardContent>
        </Card>
    );
}
