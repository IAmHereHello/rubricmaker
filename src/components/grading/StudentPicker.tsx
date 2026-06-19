import { Button } from '@/components/ui/button';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

interface StudentPickerProps {
    nameInput: string;
    onNameSelect: (name: string) => void;
    openCombobox: boolean;
    onOpenComboboxChange: (open: boolean) => void;
    availableStudents: string[];
    activeStudentNames: string[];
    studentOrder: string[];
}

export function StudentPicker({
    nameInput,
    onNameSelect,
    openCombobox,
    onOpenComboboxChange,
    availableStudents,
    activeStudentNames,
    studentOrder,
}: StudentPickerProps) {
    return (
        <div className="space-y-2 relative">
            <Label htmlFor="student-name">Student Name (Stack Building)</Label>
            <Popover open={openCombobox} onOpenChange={onOpenComboboxChange}>
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openCombobox}
                        className="w-full justify-between"
                    >
                        {nameInput || 'Select next student from stack...'}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0" align="start">
                    <Command>
                        <CommandInput placeholder="Search student..." />
                        <CommandList>
                            <CommandEmpty>No student found.</CommandEmpty>
                            <CommandGroup heading="Available Students">
                                {activeStudentNames
                                    .filter((name) => !studentOrder.includes(name))
                                    .map((name) => (
                                        <CommandItem
                                            key={name}
                                            value={name}
                                            onSelect={(currentValue) => {
                                                onNameSelect(currentValue);
                                                onOpenComboboxChange(false);
                                            }}
                                        >
                                            <Check
                                                className={cn(
                                                    'mr-2 h-4 w-4',
                                                    nameInput === name ? 'opacity-100' : 'opacity-0'
                                                )}
                                            />
                                            {name}
                                        </CommandItem>
                                    ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
                Selecteer de volgende leerling van de stapel. Deze wordt toegevoegd aan de volgorde.
            </p>
        </div>
    );
}
