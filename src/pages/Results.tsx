import { GradedStudentsTable } from '@/components/GradedStudentsTable';
import { QuestionAnalyticsPanel } from '@/components/QuestionAnalyticsPanel';
import { ArrowLeft, Users, FileSpreadsheet, Eye, ChevronDown } from 'lucide-react';
import { useResultsStore } from '@/hooks/useResultsStore';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRubricStore } from '@/hooks/useRubricStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { Rubric, GradedStudent } from '@/types/rubric';


export default function Results() {
    const navigate = useNavigate();
    const { rubrics } = useRubricStore();
    const { fetchResults, results } = useResultsStore();
    const { t } = useLanguage();
    const [analyticsOpen, setAnalyticsOpen] = useState<Record<string, boolean>>({});

    useEffect(() => {
        rubrics.forEach(rubric => {
            fetchResults(rubric.id);
        });
    }, [rubrics.length, fetchResults]);

    // Group students by Class -> Rubric
    const groupedResults = useMemo(() => {
        const groups: Record<string, Record<string, { rubric: Rubric; students: GradedStudent[] }>> = {};

        rubrics.forEach(rubric => {
            // Use results from our new E2EE store instead of local rubric.gradedStudents
            const students = results[rubric.id] || [];

            if (students.length > 0) {
                students.forEach(student => {
                    const className = student.className || 'Unassigned Class';

                    if (!groups[className]) {
                        groups[className] = {};
                    }

                    if (!groups[className][rubric.id]) {
                        groups[className][rubric.id] = {
                            rubric: rubric,
                            students: []
                        };
                    }

                    groups[className][rubric.id].students.push(student);
                });
            }
        });

        return groups;
    }, [rubrics, results]);


    const handleStartReview = (rubricId: string, className: string) => {
        // Navigate to HorizontalGrade with query param mode=review
        navigate(`/grade/${rubricId}/horizontal?mode=review`, {
            state: {
                className: className
            }
        });
    };

    const hasResults = Object.keys(groupedResults).length > 0;

    return (
        <div className="min-h-screen bg-background pb-12">
            <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <Button variant="ghost" onClick={() => navigate('/')} className="gap-2">
                            <ArrowLeft className="h-4 w-4" />
                            Back to Dashboard
                        </Button>
                        <h1 className="text-lg font-semibold">Results Dashboard</h1>
                        <div className="w-20" />
                    </div>
                </div>
            </header>

            <div className="container mx-auto px-4 py-8">
                {!hasResults ? (
                    <div className="text-center py-12">
                        <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                            <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <h2 className="text-xl font-semibold mb-2">No Grading Results Yet</h2>
                        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                            Start grading students to see results appear here. Results are grouped by class and rubric.
                        </p>
                        <Button onClick={() => navigate('/')}>Go to Dashboard</Button>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {Object.entries(groupedResults).sort().map(([className, rubricsMap]) => (
                            <div key={className} className="space-y-4">
                                <h2 className="text-2xl font-bold flex items-center gap-2 text-primary">
                                    <Users className="h-6 w-6" />
                                    {className}
                                </h2>

                                <div className="grid gap-6">
                                    {Object.entries(rubricsMap).map(([rubricId, data]) => (
                                        <div key={rubricId} className="border rounded-lg p-4 bg-card">
                                            <div className="flex items-center justify-between mb-4">
                                                <div>
                                                    <h3 className="font-semibold text-lg">{data.rubric.name}</h3>
                                                    <p className="text-sm text-muted-foreground">
                                                        {data.students.length} students graded
                                                    </p>
                                                </div>
                                                <div className="flex gap-2">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => handleStartReview(rubricId, className)}
                                                        className="gap-2"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                        Review & Edit
                                                    </Button>
                                                </div>
                                            </div>

                                            <Card className="mb-4">
                                                <CardHeader
                                                    className="flex cursor-pointer flex-row items-center justify-between py-3"
                                                    onClick={() =>
                                                        setAnalyticsOpen((prev) => ({
                                                            ...prev,
                                                            [rubricId]: !prev[rubricId],
                                                        }))
                                                    }
                                                >
                                                    <CardTitle className="text-base">
                                                        {t('analytics.title')}
                                                    </CardTitle>
                                                    <ChevronDown
                                                        className={`h-4 w-4 transition-transform ${analyticsOpen[rubricId] ? 'rotate-180' : ''}`}
                                                    />
                                                </CardHeader>
                                                {analyticsOpen[rubricId] && (
                                                    <CardContent>
                                                        <QuestionAnalyticsPanel
                                                            rubric={data.rubric}
                                                            students={data.students}
                                                        />
                                                    </CardContent>
                                                )}
                                            </Card>
                                            <GradedStudentsTable
                                                rubric={data.rubric}
                                                students={data.students}
                                                hideClear
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

        </div>
    );
}
