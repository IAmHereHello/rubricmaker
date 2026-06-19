import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Student session pages (where students self-assess via a shared link) previously
 * relied on Supabase cloud tables (class_sessions, session_students) that do not
 * exist in the local SQLite database. This feature is not available in local mode.
 *
 * To re-enable it, add session management endpoints to server/server.js and
 * the corresponding tables to server/schema.sql.
 */
export default function StudentSessionPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <Card className="max-w-md w-full">
                <CardHeader>
                    <CardTitle>Feature Not Available</CardTitle>
                    <CardDescription>
                        Student self-assessment sessions require a Supabase backend and are not
                        available in local mode.
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                    Teachers can still grade students directly using Vertical or Horizontal Grading
                    from the rubric dashboard.
                </CardContent>
            </Card>
        </div>
    );
}
