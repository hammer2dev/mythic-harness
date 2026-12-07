import { useEffect, useRef, useState, type ReactElement, type PointerEvent } from "react";
import { HoverCard as HoverCardPrimitive } from "radix-ui";
import { Anchor, createPopperScope } from "@radix-ui/react-popper";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card.js";
import { cn } from "@/components/lib/utils.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";

const useHoverCardScope = HoverCardPrimitive.createHoverCardScope();
const usePopperScope = createPopperScope();

/** 项目入口只读项目名与目录；悬停结束即关闭，不保存点击锁定状态。 */
export function ProjectIdentityHoverCard({
  title,
  paths,
  anchorToMenu = false,
  contentClassName,
  children,
}: {
  title: string;
  paths: readonly string[];
  anchorToMenu?: boolean;
  contentClassName?: string;
  children: ReactElement;
}) {
  const { intl } = useMythicHarnessIntl();
  const scope = useHoverCardScope(undefined);
  const popperScope = usePopperScope(scope.__scopeHoverCard);
  const trigger = useRef<HTMLAnchorElement>(null);
  // 固定偏移会把不存在的滚动条也算进去；让定位器直接读取菜单外沿，仍以行高确定纵向位置。
  const menuAnchor = useRef({
    get contextElement() {
      return trigger.current ?? undefined;
    },
    getBoundingClientRect() {
      const row = trigger.current;
      if (!row) return new DOMRect();
      const bounds = row.getBoundingClientRect();
      const menu = row.closest('[role="menu"]')?.getBoundingClientRect();
      return menu ? new DOMRect(menu.left, bounds.top, menu.width, bounds.height) : bounds;
    },
  });
  const [open, setOpen] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const overDetails = useRef(false);
  const changeOpen = (next: boolean) => {
    clearTimeout(openTimer.current);
    setOpen(next);
  };
  const scheduleOpen = () => {
    // 菜单的指针进入会同时触发聚焦；只保留一个打开任务，避免离开后旧任务再次打开浮层。
    clearTimeout(openTimer.current);
    openTimer.current = setTimeout(() => setOpen(true), 300);
  };
  const leave = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    const next = event.relatedTarget;
    if (
      next instanceof Node &&
      (trigger.current?.contains(next) || details.current?.contains(next))
    )
      return;
    changeOpen(false);
  };
  useEffect(() => {
    clearTimeout(openTimer.current);
    setOpen(false);
    overDetails.current = false;
    return () => clearTimeout(openTimer.current);
  }, [title]);
  const msg = (id: string) => intl.formatMessage({ id });
  return (
    <HoverCard {...scope} open={open} onOpenChange={changeOpen}>
      <HoverCardTrigger
        {...scope}
        ref={trigger}
        asChild
        onPointerEnter={(event) => {
          event.preventDefault();
          if (event.pointerType !== "touch") scheduleOpen();
        }}
        onPointerLeave={leave}
        onFocus={(event) => {
          event.preventDefault();
          if (event.target.matches(":focus-visible")) scheduleOpen();
        }}
        onBlur={(event) => {
          event.preventDefault();
          const menu = event.currentTarget.closest('[role="menu"]');
          if (menu && event.relatedTarget === menu) return;
          if (event.relatedTarget || !overDetails.current) changeOpen(false);
        }}
      >
        {children}
      </HoverCardTrigger>
      {anchorToMenu && open ? <Anchor {...popperScope} virtualRef={menuAnchor} /> : null}
      <HoverCardContent
        {...scope}
        ref={details}
        data-testid="project-identity-details"
        role="tooltip"
        side="right"
        align="start"
        onPointerEnter={(event) => {
          event.preventDefault();
          overDetails.current = true;
          clearTimeout(openTimer.current);
        }}
        onPointerLeave={(event) => {
          overDetails.current = false;
          leave(event);
        }}
        className={cn(
          "w-80 max-w-(--radix-hover-card-content-available-width) rounded-xl p-0 text-ui-sm data-closed:hidden data-closed:animate-none before:absolute before:inset-y-0 before:w-1 data-[side=right]:before:-left-1 data-[side=left]:before:-right-1",
          contentClassName,
        )}
      >
        <div className="@container/project-details max-h-(--radix-hover-card-content-available-height) overflow-y-auto p-3">
          <div className="flex min-w-0 items-center gap-3 border-b border-border pb-3">
            <strong className="min-w-0 flex-1 break-words font-medium">{title}</strong>
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 @min-[16rem]/project-details:grid-cols-[auto_minmax(0,1fr)]">
            <dt className="text-remote-foreground-muted">{msg("workspaceSidebar.projectPath")}</dt>
            <dd className="min-w-0 break-all font-mono">
              {paths.length ? paths.map((path) => <div key={path}>{path}</div>) : "—"}
            </dd>
          </dl>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
