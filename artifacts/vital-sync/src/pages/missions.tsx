import { useGetMissions, useCompleteMission, getGetMissionsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, CheckCircle2, Circle, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function MissionsPage() {
  const { data: missions, isLoading } = useGetMissions();
  const completeMission = useCompleteMission();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleComplete = (id: number) => {
    completeMission.mutate({ missionId: id }, {
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        
        toast({
          title: "Mission Secured",
          description: `+${result.xpEarned} XP added to profile.`,
          variant: "default",
          className: "border-primary bg-primary/10 text-primary",
        });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <header className="mb-8 pt-4">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
          <Target className="w-8 h-8 text-primary" /> Active Missions
        </h1>
        <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Execute directives to earn XP</p>
      </header>

      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : missions && missions.length > 0 ? (
        <div className="space-y-4">
          {missions.map((mission, index) => (
            <div 
              key={mission.id} 
              className={`bg-card border ${mission.completed ? 'border-primary/20 opacity-70' : 'border-card-border hover:border-primary/50'} p-5 md:p-6 rounded-2xl transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in slide-in-from-bottom-4`}
              style={{ animationDelay: `${index * 100}ms`, animationFillMode: 'both' }}
            >
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-3">
                  {mission.completed ? (
                    <CheckCircle2 className="w-6 h-6 text-primary" />
                  ) : (
                    <Circle className="w-6 h-6 text-muted-foreground" />
                  )}
                  <h3 className={`text-xl font-bold uppercase tracking-tight ${mission.completed ? 'text-primary/70 line-through' : 'text-white'}`}>
                    {mission.title}
                  </h3>
                </div>
                <p className="text-muted-foreground text-sm pl-9">{mission.description}</p>
                <div className="pl-9 flex gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary text-muted-foreground">
                    {mission.category}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                    <Zap className="w-3 h-3 mr-1" /> {mission.xpReward} XP
                  </span>
                </div>
              </div>

              {!mission.completed && (
                <Button 
                  onClick={() => handleComplete(mission.id)}
                  disabled={completeMission.isPending}
                  className="w-full sm:w-auto h-12 bg-secondary hover:bg-primary hover:text-black text-white font-bold uppercase tracking-wider transition-all"
                >
                  Complete
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <p className="text-muted-foreground font-bold uppercase tracking-widest">No active missions available.</p>
        </div>
      )}
    </div>
  );
}
