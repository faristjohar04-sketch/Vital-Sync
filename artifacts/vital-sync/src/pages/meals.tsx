import { useState } from "react";
import { useGetMeals, useCreateMeal, getGetMealsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Utensils, Plus, Zap, Activity } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export function MealsPage() {
  const { data: meals, isLoading } = useGetMeals();
  const createMeal = useCreateMeal();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
    notes: ""
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMeal.mutate({
      data: {
        name: formData.name,
        calories: Number(formData.calories) || 0,
        protein: Number(formData.protein) || 0,
        carbs: Number(formData.carbs) || 0,
        fat: Number(formData.fat) || 0,
        notes: formData.notes
      }
    }, {
      onSuccess: () => {
        setIsFormOpen(false);
        setFormData({ name: "", calories: "", protein: "", carbs: "", fat: "", notes: "" });
        queryClient.invalidateQueries({ queryKey: getGetMealsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        toast({
          title: "Fuel Logged",
          description: "+10 XP earned.",
          className: "border-primary bg-primary/10 text-primary",
        });
      }
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">
      <header className="flex justify-between items-end mb-8 pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Utensils className="w-8 h-8 text-primary" /> Fuel Log
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Track macros, earn XP</p>
        </div>
        {!isFormOpen && (
          <Button 
            onClick={() => setIsFormOpen(true)}
            className="bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_15px_rgba(0,255,0,0.3)] transition-all"
          >
            <Plus className="w-4 h-4 mr-2" /> Add Fuel
          </Button>
        )}
      </header>

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-card border border-primary/30 p-6 rounded-2xl shadow-[0_0_20px_rgba(0,255,0,0.05)] space-y-4 animate-in slide-in-from-top-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Meal Designation</Label>
              <Input required value={formData.name} onChange={e => handleInputChange('name', e.target.value)} placeholder="e.g. Grilled Chicken & Rice" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Calories</Label>
              <Input type="number" required value={formData.calories} onChange={e => handleInputChange('calories', e.target.value)} placeholder="e.g. 650" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Protein (g)</Label>
              <Input type="number" required value={formData.protein} onChange={e => handleInputChange('protein', e.target.value)} placeholder="e.g. 45" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Carbs (g)</Label>
              <Input type="number" required value={formData.carbs} onChange={e => handleInputChange('carbs', e.target.value)} placeholder="e.g. 60" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Fat (g)</Label>
              <Input type="number" required value={formData.fat} onChange={e => handleInputChange('fat', e.target.value)} placeholder="e.g. 15" className="bg-background border-border" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Notes (Optional)</Label>
              <Input value={formData.notes} onChange={e => handleInputChange('notes', e.target.value)} placeholder="e.g. Post-workout meal" className="bg-background border-border" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} className="uppercase font-bold tracking-wider">Cancel</Button>
            <Button type="submit" disabled={createMeal.isPending} className="bg-primary text-black uppercase font-bold tracking-wider hover:bg-primary/90">
              {createMeal.isPending ? "Logging..." : "Log Fuel & +10 XP"}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : meals && meals.length > 0 ? (
        <div className="space-y-4">
          {meals.map((meal, index) => (
            <div 
              key={meal.id} 
              className="bg-card border border-card-border p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in slide-in-from-bottom-4 hover:border-primary/30 transition-colors"
              style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
            >
              <div>
                <h3 className="font-bold text-lg uppercase tracking-tight text-white flex items-center gap-2">
                  {meal.name}
                  <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded font-bold border border-primary/30">
                    <Zap className="w-3 h-3 inline mr-1" />+10 XP
                  </span>
                </h3>
                <div className="text-xs text-muted-foreground uppercase tracking-widest mt-1">
                  {format(new Date(meal.loggedAt), "MMM d, yyyy • HH:mm")}
                </div>
                {meal.notes && <p className="text-sm text-muted-foreground mt-2">{meal.notes}</p>}
              </div>
              
              <div className="flex items-center gap-4 bg-background p-3 rounded-xl border border-border">
                <div className="text-center">
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Cals</div>
                  <div className="font-mono font-bold text-white">{meal.calories}</div>
                </div>
                <div className="w-px h-8 bg-border" />
                <div className="text-center">
                  <div className="text-xs font-bold text-primary uppercase tracking-widest">Pro</div>
                  <div className="font-mono font-bold text-white">{meal.protein}g</div>
                </div>
                <div className="text-center">
                  <div className="text-xs font-bold text-orange-400 uppercase tracking-widest">Carb</div>
                  <div className="font-mono font-bold text-white">{meal.carbs}g</div>
                </div>
                <div className="text-center">
                  <div className="text-xs font-bold text-blue-400 uppercase tracking-widest">Fat</div>
                  <div className="font-mono font-bold text-white">{meal.fat}g</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest mb-4">No fuel logged yet.</p>
          <Button onClick={() => setIsFormOpen(true)} variant="outline" className="uppercase font-bold tracking-wider border-border hover:border-primary hover:text-primary">
            Initialize Log
          </Button>
        </div>
      )}
    </div>
  );
}
