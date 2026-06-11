import { useState } from "react";
import { useGetWorkouts, useCreateWorkout, getGetWorkoutsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey, getGetAlignmentQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dumbbell, Plus, Zap, Activity, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useActionReward } from "@/hooks/use-action-reward";

export function WorkoutsPage() {
  const { data: workouts, isLoading } = useGetWorkouts();
  const createWorkout = useCreateWorkout();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { captureAndShow } = useActionReward();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    duration: "",
    type: "",
    notes: ""
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createWorkout.mutate({
      data: {
        name: formData.name,
        duration: Number(formData.duration) || 0,
        type: formData.type,
        notes: formData.notes
      }
    }, {
      onSuccess: () => {
        setIsFormOpen(false);
        setFormData({ name: "", duration: "", type: "", notes: "" });
        captureAndShow({ action: "Workout Logged", actionType: "workout", xp: 25, evidenceLabel: "Training Evidence Added to Vault", alignmentType: "general" });
        queryClient.invalidateQueries({ queryKey: getGetWorkoutsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">
      <header className="flex justify-between items-end mb-8 pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Dumbbell className="w-8 h-8 text-primary" /> Training Log
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Log sessions, earn XP</p>
        </div>
        {!isFormOpen && (
          <Button 
            onClick={() => setIsFormOpen(true)}
            className="bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_15px_rgba(0,255,0,0.3)] transition-all"
          >
            <Plus className="w-4 h-4 mr-2" /> Log Session
          </Button>
        )}
      </header>

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-card border border-primary/30 p-6 rounded-2xl shadow-[0_0_20px_rgba(0,255,0,0.05)] space-y-4 animate-in slide-in-from-top-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Session Designation</Label>
              <Input required value={formData.name} onChange={e => setFormData(p => ({...p, name: e.target.value}))} placeholder="e.g. Upper Body Power" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Training Type</Label>
              <Select value={formData.type} onValueChange={(val) => setFormData(p => ({...p, type: val}))} required>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Strength">Strength</SelectItem>
                  <SelectItem value="Cardio">Cardio</SelectItem>
                  <SelectItem value="HIIT">HIIT</SelectItem>
                  <SelectItem value="Mobility">Mobility</SelectItem>
                  <SelectItem value="Sport">Sport-Specific</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Duration (Minutes)</Label>
              <Input type="number" required value={formData.duration} onChange={e => setFormData(p => ({...p, duration: e.target.value}))} placeholder="e.g. 45" className="bg-background border-border" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Mission Notes (Optional)</Label>
              <Input value={formData.notes} onChange={e => setFormData(p => ({...p, notes: e.target.value}))} placeholder="e.g. PR on Bench Press!" className="bg-background border-border" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} className="uppercase font-bold tracking-wider">Cancel</Button>
            <Button type="submit" disabled={createWorkout.isPending} className="bg-primary text-black uppercase font-bold tracking-wider hover:bg-primary/90">
              {createWorkout.isPending ? "Logging..." : "Log Training & +25 XP"}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : workouts && workouts.length > 0 ? (
        <div className="space-y-4">
          {workouts.map((workout, index) => (
            <div 
              key={workout.id} 
              className="bg-card border border-card-border p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in slide-in-from-bottom-4 hover:border-primary/30 transition-colors"
              style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
            >
              <div>
                <h3 className="font-bold text-lg uppercase tracking-tight text-white flex items-center gap-2">
                  {workout.name}
                  <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded font-bold border border-primary/30">
                    <Zap className="w-3 h-3 inline mr-1" />+25 XP
                  </span>
                </h3>
                <div className="text-xs text-muted-foreground uppercase tracking-widest mt-1 flex items-center gap-2">
                  <span>{format(new Date(workout.loggedAt), "MMM d, yyyy")}</span>
                  <span className="w-1 h-1 rounded-full bg-border" />
                  <span className="text-primary">{workout.type}</span>
                </div>
                {workout.notes && <p className="text-sm text-muted-foreground mt-2 border-l-2 border-primary/30 pl-3">{workout.notes}</p>}
              </div>
              
              <div className="flex items-center gap-3 bg-background px-4 py-3 rounded-xl border border-border shrink-0">
                <Clock className="w-5 h-5 text-muted-foreground" />
                <div className="font-mono font-bold text-xl text-white">{workout.duration}</div>
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest">MIN</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <Dumbbell className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest mb-4">No training logged yet.</p>
          <Button onClick={() => setIsFormOpen(true)} variant="outline" className="uppercase font-bold tracking-wider border-border hover:border-primary hover:text-primary">
            Commence Training
          </Button>
        </div>
      )}
    </div>
  );
}
