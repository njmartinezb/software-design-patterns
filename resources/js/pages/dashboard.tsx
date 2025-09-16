/*
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Composite Dashboard',
        href: dashboard().url,
    },
];

export default function Dashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Composite Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
            </div>
        </AppLayout>
    );
}
*/

import { useEffect, useMemo, useState } from "react";
import AppLayout from "@/layouts/app-layout";
import { dashboard } from "@/routes";
import { type BreadcrumbItem } from "@/types";
import { Head } from "@inertiajs/react";

// shadcn/ui
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Accordion,
    AccordionItem,
    AccordionTrigger,
    AccordionContent,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogTrigger,
    DialogClose,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

// icons
import {
    Plus,
    Pencil,
    Trash2,
    CheckCircle2,
    Eye,
    ChevronDown,
    Loader2,
    Save,
    X,
} from "lucide-react";

type ID = number;

type FieldType = "text" | "number" | "boolean";
type FieldModel = {

    id: ID;
    data_type: FieldType | string;
    value: any;
    name: string;
    finalized: boolean;
    form_id: ID;
    created_at?: string;
    updated_at?: string;
};

type FormModel = {
    id: ID;
    name: string;
    task_id: ID;
    fields?: FieldModel[];
};

type TaskModel = {
    id: ID;
    title: string;
    description?: string | null;
    workflow_id: ID;
    forms?: FormModel[];
};

type WorkflowModel = {
    id: ID;
    name: string;
    finalized_by?: ID | null;
    tasks?: TaskModel[];
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Composite Dashboard", href: dashboard().url },
];

/** ---------- API UTIL ---------- */
const API_BASE = "/api";

function getCSRF(): string | undefined {
    const el = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
    return el?.content;
}

async function api<T>(
    url: string,
    opts: RequestInit = {},
    jsonBody?: unknown
): Promise<T> {
    const headers: HeadersInit = {
        Accept: "application/json",
        ...(jsonBody ? { "Content-Type": "application/json" } : {}),
        "X-Requested-With": "XMLHttpRequest",
    };
    const csrf = getCSRF();
    if (csrf) headers["X-CSRF-TOKEN"] = csrf;

    const res = await fetch(url, {
        method: opts.method ?? "GET",
        credentials: "include",
        headers: { ...headers, ...(opts.headers ?? {}) },
        body: jsonBody ? JSON.stringify(jsonBody) : opts.body,
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
}

/** ---------- PAGE ---------- */
export default function Dashboard() {
    const [loading, setLoading] = useState<boolean>(true);
    const [workflows, setWorkflows] = useState<WorkflowModel[]>([]);
    const [selectedWorkflowId, setSelectedWorkflowId] = useState<ID | null>(null);
    const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
    const [error, setError] = useState<string | null>(null);

    // Create/Edit dialog state (simple, per-entity)
    const [wfCreateOpen, setWfCreateOpen] = useState(false);
    const [wfEditOpen, setWfEditOpen] = useState<null | WorkflowModel>(null);

    const [taskEditOpen, setTaskEditOpen] = useState<null | TaskModel>(null);
    const [taskCreateForWf, setTaskCreateForWf] = useState<null | WorkflowModel>(
        null
    );

    const [formEditOpen, setFormEditOpen] = useState<null | FormModel>(null);
    const [formCreateForTask, setFormCreateForTask] = useState<null | TaskModel>(
        null
    );

    const [fieldEditOpen, setFieldEditOpen] = useState<null | FieldModel>(null);
    const [fieldCreateForForm, setFieldCreateForForm] =
        useState<null | FormModel>(null);

    // New Workflow builder (minimal: name + at least one task)
    const [newWf, setNewWf] = useState<{
        name: string;
        tasks: { title: string; description?: string }[];
    }>({ name: "", tasks: [{ title: "", description: "" }] });

    // Helpers
    const setBusy = (key: string, val: boolean) =>
        setBusyIds((p) => ({ ...p, [key]: val }));

    const selectedWorkflow = useMemo(
        () => workflows.find((w) => w.id === selectedWorkflowId) || null,
        [selectedWorkflowId, workflows]
    );

    /** ---------- LOAD ---------- */
    async function loadWorkflows() {
        setLoading(true);
        setError(null);
        try {
            // eager-load nested structure
            const data = await api<{ data: WorkflowModel[] }>(
                `${API_BASE}/workflows?with_structure=1&per_page=100`
            );
            setWorkflows(data.data ?? []);
            if (data.data?.length && selectedWorkflowId == null) {
                setSelectedWorkflowId(data.data[0].id);
            }
        } catch (e: any) {
            setError(e.message || "Failed to load");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadWorkflows();
    }, []);

    /** ---------- CRUD + FINALIZE ACTIONS ---------- */
    // ---- Workflow ----
    async function createWorkflow() {
        setBusy("wf:create", true);
        try {
            const payload = {
                name: newWf.name.trim(),
                tasks: newWf.tasks
                    .filter((t) => t.title.trim().length > 0)
                    .map((t) => ({ title: t.title.trim(), description: t.description })),
            };
            const wf = await api<WorkflowModel>(`${API_BASE}/workflows`, { method: "POST" }, payload);
            setWfCreateOpen(false);
            setNewWf({ name: "", tasks: [{ title: "", description: "" }] });
            setWorkflows((prev) => [wf, ...prev]);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy("wf:create", false);
        }
    }

    async function updateWorkflow(wf: WorkflowModel) {
        setBusy(`wf:upd:${wf.id}`, true);
        try {
            const updated = await api<WorkflowModel>(
                `${API_BASE}/workflows/${wf.id}`,
                { method: "PUT" },
                { name: wf.name, finalized_by: wf.finalized_by ?? null }
            );
            setWorkflows((prev) => prev.map((p) => (p.id === wf.id ? { ...p, ...updated } : p)));
            setWfEditOpen(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`wf:upd:${wf.id}`, false);
        }
    }

    async function deleteWorkflow(id: ID) {
        setBusy(`wf:del:${id}`, true);
        try {
            await api(`${API_BASE}/workflows/${id}`, { method: "DELETE" });
            setWorkflows((prev) => prev.filter((w) => w.id !== id));
            if (selectedWorkflowId === id) setSelectedWorkflowId(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`wf:del:${id}`, false);
        }
    }

    async function finalizeWorkflow(id: ID) {
        setBusy(`wf:fin:${id}`, true);
        try {
            await api(`${API_BASE}/workflows/${id}/finalize`, { method: "POST" });
            await loadWorkflows();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`wf:fin:${id}`, false);
        }
    }

    // ---- Task ----
    async function createTask(forWorkflow: WorkflowModel, values: { title: string; description?: string }) {
        setBusy(`task:create:${forWorkflow.id}`, true);
        try {
            const task = await api<TaskModel>(`${API_BASE}/tasks`, { method: "POST" }, {
                title: values.title,
                description: values.description,
                workflow_id: forWorkflow.id,
            });
            setWorkflows((prev) =>
                prev.map((w) =>
                    w.id === forWorkflow.id ? { ...w, tasks: [...(w.tasks ?? []), task] } : w
                )
            );
            setTaskCreateForWf(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`task:create:${forWorkflow.id}`, false);
        }
    }

    async function updateTask(task: TaskModel) {
        setBusy(`task:upd:${task.id}`, true);
        try {
            const updated = await api<TaskModel>(`${API_BASE}/tasks/${task.id}`, { method: "PUT" }, {
                title: task.title,
                description: task.description ?? null,
            });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => (t.id === task.id ? { ...t, ...updated } : t)),
                }))
            );
            setTaskEditOpen(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`task:upd:${task.id}`, false);
        }
    }

    async function deleteTask(task: TaskModel) {
        setBusy(`task:del:${task.id}`, true);
        try {
            await api(`${API_BASE}/tasks/${task.id}`, { method: "DELETE" });
            setWorkflows((prev) =>
                prev.map((w) => ({ ...w, tasks: (w.tasks ?? []).filter((t) => t.id !== task.id) }))
            );
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`task:del:${task.id}`, false);
        }
    }

    async function finalizeTask(task: TaskModel) {
        setBusy(`task:fin:${task.id}`, true);
        try {
            await api(`${API_BASE}/tasks/${task.id}/finalize`, { method: "POST" });
            await loadWorkflows();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`task:fin:${task.id}`, false);
        }
    }

    // ---- Form ----
    async function createForm(forTask: TaskModel, values: { name: string }) {
        setBusy(`form:create:${forTask.id}`, true);
        try {
            const form = await api<FormModel>(`${API_BASE}/forms`, { method: "POST" }, {
                name: values.name,
                task_id: forTask.id,
            });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) =>
                        t.id === forTask.id ? { ...t, forms: [...(t.forms ?? []), form] } : t
                    ),
                }))
            );
            setFormCreateForTask(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`form:create:${forTask.id}`, false);
        }
    }

    async function updateForm(form: FormModel) {
        setBusy(`form:upd:${form.id}`, true);
        try {
            const updated = await api<FormModel>(`${API_BASE}/forms/${form.id}`, { method: "PUT" }, { name: form.name });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => ({
                        ...t,
                        forms: (t.forms ?? []).map((f) => (f.id === form.id ? { ...f, ...updated } : f)),
                    })),
                }))
            );
            setFormEditOpen(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`form:upd:${form.id}`, false);
        }
    }

    async function deleteForm(form: FormModel) {
        setBusy(`form:del:${form.id}`, true);
        try {
            await api(`${API_BASE}/forms/${form.id}`, { method: "DELETE" });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => ({
                        ...t,
                        forms: (t.forms ?? []).filter((f) => f.id !== form.id),
                    })),
                }))
            );
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`form:del:${form.id}`, false);
        }
    }

    async function finalizeForm(form: FormModel) {
        setBusy(`form:fin:${form.id}`, true);
        try {
            await api(`${API_BASE}/forms/${form.id}/finalize`, { method: "POST" });
            await loadWorkflows();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`form:fin:${form.id}`, false);
        }
    }

    // ---- Field ----
    async function createField(forForm: FormModel, values: { data_type: FieldType; value?: any; finalized?: boolean, name?: string }) {
        setBusy(`field:create:${forForm.id}`, true);
        try {
            const field = await api<FieldModel>(`${API_BASE}/fields`, { method: "POST" }, {
                data_type: values.data_type,
                value: values.value ?? null,
                finalized: !!values.finalized,
                form_id: forForm.id,
                name: values.name ?? null
            });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => ({
                        ...t,
                        forms: (t.forms ?? []).map((f) =>
                            f.id === forForm.id ? { ...f, fields: [...(f.fields ?? []), field] } : f
                        ),
                    })),
                }))
            );
            setFieldCreateForForm(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`field:create:${forForm.id}`, false);
        }
    }

    async function updateField(field: FieldModel) {
        setBusy(`field:upd:${field.id}`, true);
        try {
            const updated = await api<FieldModel>(`${API_BASE}/fields/${field.id}`, { method: "PUT" }, {
                data_type: field.data_type,
                value: field.value,
                finalized: field.finalized,
            });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => ({
                        ...t,
                        forms: (t.forms ?? []).map((f) => ({
                            ...f,
                            fields: (f.fields ?? []).map((fld) => (fld.id === field.id ? { ...fld, ...updated } : fld)),
                        })),
                    })),
                }))
            );
            setFieldEditOpen(null);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`field:upd:${field.id}`, false);
        }
    }

    async function deleteField(field: FieldModel) {
        setBusy(`field:del:${field.id}`, true);
        try {
            await api(`${API_BASE}/fields/${field.id}`, { method: "DELETE" });
            setWorkflows((prev) =>
                prev.map((w) => ({
                    ...w,
                    tasks: (w.tasks ?? []).map((t) => ({
                        ...t,
                        forms: (t.forms ?? []).map((f) => ({
                            ...f,
                            fields: (f.fields ?? []).filter((fld) => fld.id !== field.id),
                        })),
                    })),
                }))
            );
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`field:del:${field.id}`, false);
        }
    }

    async function finalizeField(field: FieldModel) {
        setBusy(`field:fin:${field.id}`, true);
        try {
            await api(`${API_BASE}/fields/${field.id}/finalize`, { method: "POST" });
            await loadWorkflows();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setBusy(`field:fin:${field.id}`, false);
        }
    }

    /** ---------- SMALL FORMS ---------- */
    function FieldValueEditor({
        value,
        type,
        onChange,
    }: {
        value: any;
        type: FieldType | string;
        onChange: (v: any) => void;
    }) {
        if (type === "boolean") {
            return (
                <div className="flex items-center gap-2">
                    <Switch checked={!!value} onCheckedChange={(v) => onChange(!!v)} />
                    <span className="text-sm">{value ? "True" : "False"}</span>
                </div>
            );
        }
        if (type === "number") {
            return <Input type="number" value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;
        }
        // text default
        return <Input type="text" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    }

    /** ---------- RENDER ---------- */
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Composite Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">

                {/* Header actions */}
                <div className="flex items-center justify-between">
                    <h1 className="text-xl font-semibold">Composite Dashboard</h1>

                    <div className="flex items-center gap-2">
                        <Button variant="secondary" onClick={loadWorkflows} disabled={loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Eye className="mr-2 h-4 w-4" />}
                            Refresh
                        </Button>

                        <Dialog open={wfCreateOpen} onOpenChange={setWfCreateOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <Plus className="mr-2 h-4 w-4" /> New Workflow
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-[650px]">
                                <DialogHeader>
                                    <DialogTitle>Create Workflow</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                    <div>
                                        <Label htmlFor="wf-name">Name</Label>
                                        <Input id="wf-name" value={newWf.name} onChange={(e) => setNewWf((p) => ({ ...p, name: e.target.value }))} placeholder="Onboarding" />
                                    </div>

                                    <div className="rounded-md border p-3">
                                        <div className="mb-2 font-medium">Tasks (at least one)</div>
                                        <div className="space-y-3">
                                            {newWf.tasks.map((t, idx) => (
                                                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                    <div>
                                                        <Label>Title</Label>
                                                        <Input
                                                            value={t.title}
                                                            onChange={(e) => {
                                                                const title = e.target.value;
                                                                setNewWf((p) => {
                                                                    const tasks = [...p.tasks];
                                                                    tasks[idx] = { ...tasks[idx], title };
                                                                    return { ...p, tasks };
                                                                });
                                                            }}
                                                            placeholder="Collect Info"
                                                        />
                                                    </div>
                                                    <div>
                                                        <Label>Description</Label>
                                                        <Input
                                                            value={t.description ?? ""}
                                                            onChange={(e) => {
                                                                const description = e.target.value;
                                                                setNewWf((p) => {
                                                                    const tasks = [...p.tasks];
                                                                    tasks[idx] = { ...tasks[idx], description };
                                                                    return { ...p, tasks };
                                                                });
                                                            }}
                                                            placeholder="optional"
                                                        />
                                                    </div>
                                                    <div className="sm:col-span-2 flex justify-end">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                setNewWf((p) => ({ ...p, tasks: p.tasks.filter((_, i) => i !== idx) }))
                                                            }
                                                            disabled={newWf.tasks.length === 1}
                                                        >
                                                            <Trash2 className="mr-2 h-4 w-4" /> Remove Task
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}

                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setNewWf((p) => ({ ...p, tasks: [...p.tasks, { title: "", description: "" }] }))}
                                            >
                                                <Plus className="mr-2 h-4 w-4" /> Add Task
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                                <DialogFooter className="gap-2">
                                    <DialogClose asChild>
                                        <Button variant="ghost">
                                            <X className="mr-2 h-4 w-4" /> Cancel
                                        </Button>
                                    </DialogClose>
                                    <Button onClick={createWorkflow} disabled={!newWf.name.trim() || !newWf.tasks.some(t => t.title.trim()) || busyIds["wf:create"]}>
                                        {busyIds["wf:create"] ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                        Create
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>

                {/* Errors */}
                {error && (
                    <div className="rounded-md border border-destructive bg-destructive/5 p-3 text-sm">
                        {error}
                    </div>
                )}

                {/* Workflows Table */}
                <div className="rounded-lg border">
                    <Table>
                        <TableCaption>All workflows</TableCaption>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[50px]"></TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Finalized By</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={4}>
                                        <div className="flex items-center gap-2 py-6">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            <span>Loading...</span>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : workflows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4}>No workflows yet.</TableCell>
                                </TableRow>
                            ) : (
                                workflows.map((wf) => (
                                    <TableRow key={wf.id} className={selectedWorkflowId === wf.id ? "bg-muted/30" : ""}>
                                        <TableCell className="align-top">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setSelectedWorkflowId((prev) => (prev === wf.id ? null : wf.id))}
                                                title="Toggle details"
                                            >
                                                <ChevronDown className={`h-4 w-4 transition-transform ${selectedWorkflowId === wf.id ? "rotate-180" : ""}`} />
                                            </Button>
                                        </TableCell>
                                        <TableCell className="align-top">
                                            <div className="font-medium">{wf.name}</div>
                                            <div className="text-xs text-muted-foreground">ID #{wf.id}</div>
                                        </TableCell>
                                        <TableCell className="align-top">{wf.finalized_by ?? "—"}</TableCell>
                                        <TableCell className="align-top">
                                            <div className="flex justify-end gap-2">
                                                <Button variant="ghost" size="sm" onClick={() => setWfEditOpen(wf)}>
                                                    <Pencil className="mr-1 h-4 w-4" /> Edit
                                                </Button>

                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button variant="ghost" size="sm">
                                                            <Trash2 className="mr-1 h-4 w-4" /> Delete
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Delete workflow?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                This will delete the workflow and its entire structure (tasks, forms, fields).
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => deleteWorkflow(wf.id)} disabled={!!busyIds[`wf:del:${wf.id}`]}>
                                                                Confirm
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>

                                                <Button variant="default" size="sm" onClick={() => finalizeWorkflow(wf.id)} disabled={!!busyIds[`wf:fin:${wf.id}`]}>
                                                    {busyIds[`wf:fin:${wf.id}`] ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
                                                    Finalize
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Details (Accordions) */}
                {selectedWorkflow && (
                    <div className="rounded-lg border p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-semibold">Workflow: {selectedWorkflow.name}</h2>
                                <p className="text-xs text-muted-foreground">
                                    Nested structure (Tasks → Forms → Fields)
                                </p>
                            </div>
                            <Button size="sm" variant="outline" onClick={() => setTaskCreateForWf(selectedWorkflow)}>
                                <Plus className="mr-2 h-4 w-4" /> Add Task
                            </Button>
                        </div>

                        <Accordion type="multiple" className="w-full">
                            {(selectedWorkflow.tasks ?? []).map((task) => (
                                <AccordionItem key={task.id} value={`task-${task.id}`} className="border rounded-md px-2">
                                    <AccordionTrigger className="text-left">
                                        <div>
                                            <div className="font-medium">{task.title}</div>
                                            {task.description ? (
                                                <div className="text-xs text-muted-foreground">{task.description}</div>
                                            ) : null}
                                        </div>
                                    </AccordionTrigger>
                                    <AccordionContent>
                                        <div className="mb-2 flex items-center gap-2">
                                            <Button size="sm" variant="ghost" onClick={() => setTaskEditOpen(task)}>
                                                <Pencil className="mr-1 h-4 w-4" /> Edit Task
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button size="sm" variant="ghost">
                                                        <Trash2 className="mr-1 h-4 w-4" /> Delete Task
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Delete task?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            This deletes the task and its children (forms + fields).
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => deleteTask(task)} disabled={!!busyIds[`task:del:${task.id}`]}>
                                                            Confirm
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                            <Button size="sm" onClick={() => finalizeTask(task)} disabled={!!busyIds[`task:fin:${task.id}`]}>
                                                {busyIds[`task:fin:${task.id}`] ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
                                                Finalize Task
                                            </Button>
                                            <div className="ml-auto">
                                                <Button size="sm" variant="outline" onClick={() => setFormCreateForTask(task)}>
                                                    <Plus className="mr-2 h-4 w-4" /> Add Form
                                                </Button>
                                            </div>
                                        </div>

                                        <Accordion type="multiple" className="ml-2">
                                            {(task.forms ?? []).map((form) => (
                                                <AccordionItem key={form.id} value={`form-${form.id}`} className="border rounded px-2">
                                                    <AccordionTrigger className="text-left">
                                                        <div className="font-medium">{form.name}</div>
                                                    </AccordionTrigger>
                                                    <AccordionContent>
                                                        <div className="mb-2 flex items-center gap-2">
                                                            <Button size="sm" variant="ghost" onClick={() => setFormEditOpen(form)}>
                                                                <Pencil className="mr-1 h-4 w-4" /> Edit Form
                                                            </Button>
                                                            <AlertDialog>
                                                                <AlertDialogTrigger asChild>
                                                                    <Button size="sm" variant="ghost">
                                                                        <Trash2 className="mr-1 h-4 w-4" /> Delete Form
                                                                    </Button>
                                                                </AlertDialogTrigger>
                                                                <AlertDialogContent>
                                                                    <AlertDialogHeader>
                                                                        <AlertDialogTitle>Delete form?</AlertDialogTitle>
                                                                    </AlertDialogHeader>
                                                                    <AlertDialogFooter>
                                                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                                        <AlertDialogAction onClick={() => deleteForm(form)} disabled={!!busyIds[`form:del:${form.id}`]}>
                                                                            Confirm
                                                                        </AlertDialogAction>
                                                                    </AlertDialogFooter>
                                                                </AlertDialogContent>
                                                            </AlertDialog>
                                                            <Button size="sm" onClick={() => finalizeForm(form)} disabled={!!busyIds[`form:fin:${form.id}`]}>
                                                                {busyIds[`form:fin:${form.id}`] ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
                                                                Finalize Form
                                                            </Button>
                                                            <div className="ml-auto">
                                                                <Button size="sm" variant="outline" onClick={() => setFieldCreateForForm(form)}>
                                                                    <Plus className="mr-2 h-4 w-4" /> Add Field
                                                                </Button>
                                                            </div>
                                                        </div>

                                                        <div className="space-y-2">
                                                            {(form.fields ?? []).map((field) => (
                                                                <div key={field.id} className="rounded-md border p-3">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="min-w-20 text-xs font-medium text-muted-foreground">
                                                                            {String(field.name)}
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <FieldValueEditor
                                                                                type={(field.data_type as FieldType) ?? "text"}
                                                                                value={field.value}
                                                                                onChange={(v) =>
                                                                                    setFieldEditOpen({ ...field, value: v })
                                                                                }
                                                                            />
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-xs text-muted-foreground">Finalized</span>
                                                                            <Switch
                                                                                checked={!!field.finalized}
                                                                                onCheckedChange={(v) =>
                                                                                    setFieldEditOpen({ ...field, finalized: !!v })
                                                                                }
                                                                            />
                                                                        </div>
                                                                        <Button size="sm" variant="ghost" onClick={() => setFieldEditOpen(field)}>
                                                                            <Pencil className="mr-1 h-4 w-4" /> Edit
                                                                        </Button>
                                                                        <AlertDialog>
                                                                            <AlertDialogTrigger asChild>
                                                                                <Button size="sm" variant="ghost">
                                                                                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                                                                                </Button>
                                                                            </AlertDialogTrigger>
                                                                            <AlertDialogContent>
                                                                                <AlertDialogHeader>
                                                                                    <AlertDialogTitle>Delete field?</AlertDialogTitle>
                                                                                </AlertDialogHeader>
                                                                                <AlertDialogFooter>
                                                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                                                    <AlertDialogAction onClick={() => deleteField(field)} disabled={!!busyIds[`field:del:${field.id}`]}>
                                                                                        Confirm
                                                                                    </AlertDialogAction>
                                                                                </AlertDialogFooter>
                                                                            </AlertDialogContent>
                                                                        </AlertDialog>
                                                                        <Button size="sm" onClick={() => finalizeField(field)} disabled={!!busyIds[`field:fin:${field.id}`]}>
                                                                            {busyIds[`field:fin:${field.id}`] ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
                                                                            Finalize
                                                                        </Button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                            {(form.fields ?? []).length === 0 && (
                                                                <div className="text-sm text-muted-foreground">No fields yet.</div>
                                                            )}
                                                        </div>
                                                    </AccordionContent>
                                                </AccordionItem>
                                            ))}
                                            {(task.forms ?? []).length === 0 && (
                                                <div className="ml-2 text-sm text-muted-foreground">No forms yet.</div>
                                            )}
                                        </Accordion>
                                    </AccordionContent>
                                </AccordionItem>
                            ))}
                            {(selectedWorkflow.tasks ?? []).length === 0 && (
                                <div className="text-sm text-muted-foreground">No tasks yet.</div>
                            )}
                        </Accordion>
                    </div>
                )}

                {/* --- DIALOGS: WORKFLOW EDIT --- */}
                {wfEditOpen && (
                    <Dialog open onOpenChange={() => setWfEditOpen(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Edit Workflow</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-3">
                                <div>
                                    <Label>Name</Label>
                                    <Input
                                        value={wfEditOpen.name}
                                        onChange={(e) => setWfEditOpen({ ...wfEditOpen, name: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <Label>Finalized By (user id)</Label>
                                    <Input
                                        type="number"
                                        value={wfEditOpen.finalized_by ?? ""}
                                        onChange={(e) =>
                                            setWfEditOpen({
                                                ...wfEditOpen,
                                                finalized_by: e.target.value === "" ? null : Number(e.target.value),
                                            })
                                        }
                                        placeholder="optional"
                                    />
                                </div>
                            </div>
                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="ghost">
                                        <X className="mr-2 h-4 w-4" /> Cancel
                                    </Button>
                                </DialogClose>
                                <Button onClick={() => updateWorkflow(wfEditOpen)} disabled={!!busyIds[`wf:upd:${wfEditOpen.id}`]}>
                                    {busyIds[`wf:upd:${wfEditOpen.id}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                    Save
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}

                {/* --- DIALOGS: TASK CREATE / EDIT --- */}
                {taskCreateForWf && (
                    <Dialog open onOpenChange={() => setTaskCreateForWf(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Task</DialogTitle>
                            </DialogHeader>
                            <TaskForm
                                onCancel={() => setTaskCreateForWf(null)}
                                onSubmit={(vals) => createTask(taskCreateForWf, vals)}
                                busy={!!busyIds[`task:create:${taskCreateForWf.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}
                {taskEditOpen && (
                    <Dialog open onOpenChange={() => setTaskEditOpen(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Edit Task</DialogTitle>
                            </DialogHeader>
                            <TaskForm
                                initial={{ title: taskEditOpen.title, description: taskEditOpen.description ?? "" }}
                                onCancel={() => setTaskEditOpen(null)}
                                onSubmit={(vals) => updateTask({ ...taskEditOpen, ...vals })}
                                busy={!!busyIds[`task:upd:${taskEditOpen.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}

                {/* --- DIALOGS: FORM CREATE / EDIT --- */}
                {formCreateForTask && (
                    <Dialog open onOpenChange={() => setFormCreateForTask(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Form</DialogTitle>
                            </DialogHeader>
                            <FormForm
                                onCancel={() => setFormCreateForTask(null)}
                                onSubmit={(vals) => createForm(formCreateForTask, vals)}
                                busy={!!busyIds[`form:create:${formCreateForTask.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}
                {formEditOpen && (
                    <Dialog open onOpenChange={() => setFormEditOpen(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Edit Form</DialogTitle>
                            </DialogHeader>
                            <FormForm
                                initial={{ name: formEditOpen.name }}
                                onCancel={() => setFormEditOpen(null)}
                                onSubmit={(vals) => updateForm({ ...formEditOpen, ...vals })}
                                busy={!!busyIds[`form:upd:${formEditOpen.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}

                {/* --- DIALOGS: FIELD CREATE / EDIT --- */}
                {fieldCreateForForm && (
                    <Dialog open onOpenChange={() => setFieldCreateForForm(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Field</DialogTitle>
                            </DialogHeader>
                            <FieldForm
                                onCancel={() => setFieldCreateForForm(null)}
                                onSubmit={(vals) => createField(fieldCreateForForm, vals)}
                                busy={!!busyIds[`field:create:${fieldCreateForForm.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}
                {fieldEditOpen && (
                    <Dialog open onOpenChange={() => setFieldEditOpen(null)}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Edit Field</DialogTitle>
                            </DialogHeader>
                            <FieldForm
                                initial={{
                                    data_type: (fieldEditOpen.data_type as FieldType) ?? "text",
                                    value: fieldEditOpen.value,
                                    finalized: fieldEditOpen.finalized,
                                    name: fieldEditOpen.name
                                }}
                                onCancel={() => setFieldEditOpen(null)}
                                onSubmit={(vals) => updateField({ ...fieldEditOpen, ...vals })}
                                busy={!!busyIds[`field:upd:${fieldEditOpen.id}`]}
                            />
                        </DialogContent>
                    </Dialog>
                )}
            </div>
        </AppLayout>
    );
}

/** ---------- SMALL FORM COMPONENTS ---------- */
function TaskForm({
    initial = { title: "", description: "" },
    onCancel,
    onSubmit,
    busy,
}: {
    initial?: { title: string; description?: string };
    onCancel: () => void;
    onSubmit: (vals: { title: string; description?: string }) => void;
    busy?: boolean;
}) {
    const [title, setTitle] = useState(initial.title);
    const [description, setDescription] = useState(initial.description ?? "");
    return (
        <>
            <div className="space-y-3">
                <div>
                    <Label>Title</Label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div>
                    <Label>Description</Label>
                    <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
            </div>
            <DialogFooter className="gap-2">
                <DialogClose asChild>
                    <Button variant="ghost" onClick={onCancel}>
                        <X className="mr-2 h-4 w-4" /> Cancel
                    </Button>
                </DialogClose>
                <Button onClick={() => onSubmit({ title: title.trim(), description: description.trim() || undefined })} disabled={!title.trim() || busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save
                </Button>
            </DialogFooter>
        </>
    );
}

function FormForm({
    initial = { name: "" },
    onCancel,
    onSubmit,
    busy,
}: {
    initial?: { name: string };
    onCancel: () => void;
    onSubmit: (vals: { name: string }) => void;
    busy?: boolean;
}) {
    const [name, setName] = useState(initial.name);
    return (
        <>
            <div className="space-y-3">
                <div>
                    <Label>Name</Label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
            </div>
            <DialogFooter className="gap-2">
                <DialogClose asChild>
                    <Button variant="ghost" onClick={onCancel}>
                        <X className="mr-2 h-4 w-4" /> Cancel
                    </Button>
                </DialogClose>
                <Button onClick={() => onSubmit({ name: name.trim() })} disabled={!name.trim() || busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save
                </Button>
            </DialogFooter>
        </>
    );
}

function FieldForm({
    initial = { data_type: "text", value: "", finalized: false, name: "" },
    onCancel,
    onSubmit,
    busy,
}: {
    initial?: { data_type: FieldType; value?: any; finalized?: boolean, name?: string };
    onCancel: () => void;
    onSubmit: (vals: { data_type: FieldType; value?: any; finalized?: boolean, name?: string }) => void;
    busy?: boolean;
}) {
    const [dataType, setDataType] = useState<FieldType>(initial.data_type);
    const [value, setValue] = useState<any>(initial.value ?? (dataType === "boolean" ? false : ""));
    const [finalized, setFinalized] = useState<boolean>(!!initial.finalized);
    const [name, setName] = useState<string>(initial.name ?? "")

    return (
        <>
            <div className="space-y-3">
                <div>
                    <Label>Data Type</Label>
                    <Select value={dataType} onValueChange={(v: FieldType) => setDataType(v)}>
                        <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choose type" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="text">text</SelectItem>
                            <SelectItem value="number">number</SelectItem>
                            <SelectItem value="boolean">boolean</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Name</Label>
                    <Input type="text" value={name ?? ""} onChange={(e) => setName(e.target.value)} />
                </div>

                <div>
                    <Label>Value</Label>
                    {dataType === "boolean" ? (
                        <div className="flex items-center gap-2">
                            <Switch checked={!!value} onCheckedChange={(v) => setValue(!!v)} />
                            <span className="text-sm">{value ? "True" : "False"}</span>
                        </div>
                    ) : dataType === "number" ? (
                        <Input
                            type="number"
                            value={value ?? ""}
                            onChange={(e) => setValue(e.target.value === "" ? "" : Number(e.target.value))}
                        />
                    ) : (
                        <Input type="text" value={value ?? ""} onChange={(e) => setValue(e.target.value)} />
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <Switch checked={finalized} onCheckedChange={(v) => setFinalized(!!v)} />
                    <span className="text-sm">Finalized</span>
                </div>
            </div>

            <DialogFooter className="gap-2">
                <DialogClose asChild>
                    <Button variant="ghost" onClick={onCancel}>
                        <X className="mr-2 h-4 w-4" /> Cancel
                    </Button>
                </DialogClose>
                <Button onClick={() => onSubmit({ data_type: dataType, value, finalized, name: name ?? null })} disabled={busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save
                </Button>
            </DialogFooter>
        </>
    );
}
