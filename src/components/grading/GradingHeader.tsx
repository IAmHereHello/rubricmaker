import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, Download, Users, Lock, Save, Plus } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface GradingHeaderProps {
    rubricName: string;
    progressPercent: number;
    autosaveEnabled: boolean;
    onAutosaveChange: (enabled: boolean) => void;
    hasUnsavedChanges: boolean;
    onSaveAndExit: () => void;
    onBack: () => void;
    // LVS
    availableSessions: { id: string; name: string }[];
    selectedSessionId: string;
    onSessionChange: (classId: string) => void;
    onCreateClass: () => void;
    activeStudentCount: number;
}

export function GradingHeader({
    rubricName,
    progressPercent,
    autosaveEnabled,
    onAutosaveChange,
    hasUnsavedChanges,
    onSaveAndExit,
    onBack,
    availableSessions,
    selectedSessionId,
    onSessionChange,
    onCreateClass,
    activeStudentCount,
}: GradingHeaderProps) {
    return (
        <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
            <div className="container mx-auto px-4 py-4">
                <div className="flex items-center justify-between relative">
                    {/* Left: Back + Class Selector */}
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" onClick={onBack} className="gap-2">
                            <ArrowLeft className="h-4 w-4" />
                            Back
                        </Button>

                        <div className="flex items-center gap-2 border-l pl-4">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <Select
                                value={selectedSessionId}
                                onValueChange={(val) => {
                                    if (val === 'create_new') {
                                        onCreateClass();
                                    } else {
                                        onSessionChange(val);
                                    }
                                }}
                            >
                                <SelectTrigger className="w-[180px] h-8 text-xs">
                                    <SelectValue placeholder="Select Class" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Mijn Leerlingen (Standaard)</SelectItem>
                                    {availableSessions.map((session) => (
                                        <SelectItem key={session.id} value={session.id}>
                                            {session.name}
                                        </SelectItem>
                                    ))}
                                    <div className="border-t my-1" />
                                    <SelectItem value="create_new" className="text-primary font-medium cursor-pointer">
                                        <div className="flex items-center gap-2">
                                            <Plus className="h-3 w-3" />
                                            Nieuwe Klas
                                        </div>
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        {selectedSessionId !== 'all' && (
                            <p className="text-[10px] text-muted-foreground">
                                {activeStudentCount} leerlingen geladen.
                            </p>
                        )}
                    </div>

                    {/* Center: Rubric name + save status */}
                    <div className="flex flex-col items-center">
                        <h1 className="text-lg font-semibold truncate max-w-[200px] md:max-w-none">
                            {rubricName}
                        </h1>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                            <Lock className="h-3 w-3 text-green-600" />
                            <span className="text-green-600">Local Save Active</span>
                            <span className="mx-1">•</span>
                            <span>{hasUnsavedChanges ? 'Saving...' : 'Saved'}</span>
                        </div>
                    </div>

                    {/* Right: Autosave + Save & Exit */}
                    <div className="flex items-center gap-2 bg-secondary/20 p-1.5 rounded-lg">
                        <div className="flex items-center gap-2 px-2">
                            <span className="text-xs font-medium">Autosave</span>
                            <Switch
                                checked={autosaveEnabled}
                                onCheckedChange={onAutosaveChange}
                                className="scale-75"
                            />
                        </div>
                        <div className="h-4 w-[1px] bg-border mx-1" />
                        <Button
                            variant="outline"
                            onClick={onSaveAndExit}
                            className="gap-2 h-8 border-primary/20 hover:bg-primary/5 text-primary text-xs"
                        >
                            <Download className="h-3 w-3" />
                            Save & Exit
                        </Button>
                    </div>
                </div>
            </div>
            <Progress value={progressPercent} className="h-1 w-full rounded-none opacity-50" />
        </header>
    );
}
