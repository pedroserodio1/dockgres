import type { ReactNode } from "react";

type AppShellProps = {
  header: ReactNode;
  children: ReactNode;
};

export function AppShell(props: AppShellProps) {
  return (
    <>
      {props.header}
      {props.children}
    </>
  );
}
