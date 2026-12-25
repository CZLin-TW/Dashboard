"use client";

import { Suspense, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ListTodo, Package, Plus } from "lucide-react";
import { PageFrame } from "@/components/layout/page-frame";
import { FoodList, expired } from "@/components/lists/food-list";
import { ListTile } from "@/components/lists/list";
import { TodoList } from "@/components/lists/todo-list";
import { C } from "@/components/ui/tile";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useRevisions } from "@/hooks/use-revisions";
import { useUser } from "@/hooks/use-user";
import { HB, type FoodPage, type Households, type TodoPage } from "@/lib/api";
import { todoUrgencyOf } from "@/lib/types";

type Tab = "todos" | "food";
const NO_TODOS: TodoPage = { todos: [], done: [], templates: [], light_areas: [], members: [] };
const NO_FOOD: FoodPage = { food: [], used: [] };
const NO_HOMES: Households = { current: 0, households: [] };

export default function ListsPage() {
  return <Suspense><Lists /></Suspense>;
}

function Lists() {
  const { currentUser } = useUser();
  const [tab, setTab] = useState<Tab>(useSearchParams().get("tab") === "food" ? "food" : "todos");
  const todos = useCachedFetch<TodoPage>(HB("todos"), NO_TODOS);
  const food = useCachedFetch<FoodPage>(HB("food"), NO_FOOD);
  const { data: homes } = useCachedFetch<Households>(HB("households"), NO_HOMES, !!currentUser);
  useRevisions(["todos"], todos.refetch);          // LINE、Google、Notion 或別人改的會自己出現
  useRevisions(["food"], food.refetch);

  const [adding, setAdding] = useState<Record<Tab, boolean>>({ todos: false, food: false });
  const todoInput = useRef<HTMLInputElement>(null);
  const foodInput = useRef<HTMLInputElement>(null);
  const close = (which: Tab) => setAdding((v) => v[which] ? { ...v, [which]: false } : v);
  function add() {
    // iPhone 只在點下去的當下讓鍵盤跳出來，所以先畫出輸入框再對焦。
    flushSync(() => setAdding((v) => ({ ...v, [tab]: true })));
    (tab === "todos" ? todoInput : foodInput).current?.focus();
  }

  const overdue = todos.data.todos.filter((t) => todoUrgencyOf(t) === "overdue").length;
  const old = food.data.food.filter(expired).length;
  const home = homes.households.length > 1 ? homes.households.find((h) => h.id === homes.current)?.name : undefined;
  const empty = (list: { hasData: boolean; error: unknown }, none: string) => list.hasData ? none : list.error ? "目前讀不到清單" : "讀取中…";

  return (
    <PageFrame title="清單" narrow actions={
      <button type="button" data-add onClick={add} aria-label={tab === "todos" ? "新增待辦" : "新增庫存"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white transition-colors"
        style={{ background: tab === "todos" ? C.blue : C.orange }}><Plus className="h-6 w-6" strokeWidth={2.4} /></button>}>
      <div role="tablist" aria-label="清單" className="mb-6 grid grid-cols-2 gap-3">
        <ListTile label="待辦" icon={ListTodo} from="#4BA6FA" to="#1974DD" active={tab === "todos"} count={todos.hasData ? todos.data.todos.length : null} late={overdue ? `逾期 ${overdue}` : null} onClick={() => setTab("todos")} />
        <ListTile label="庫存" sub={home} icon={Package} from="#FBB04A" to="#EC7A12" active={tab === "food"} count={food.hasData ? food.data.food.length : null} late={old ? `過期 ${old}` : null} onClick={() => setTab("food")} />
      </div>
      {/* 兩份都留著：切過去再切回來，打到一半的字還在。 */}
      <div role="tabpanel" hidden={tab !== "todos"}>
        <TodoList page={todos.data} refetch={todos.refetch} empty={empty(todos, "沒有待辦")} adding={adding.todos} input={todoInput} onCloseAdd={() => close("todos")} />
      </div>
      <div role="tabpanel" hidden={tab !== "food"}>
        <FoodList page={food.data} homes={homes} refetch={food.refetch} empty={empty(food, home ? `${home}沒有庫存` : "沒有庫存")} adding={adding.food} input={foodInput} onCloseAdd={() => close("food")} />
      </div>
    </PageFrame>
  );
}
