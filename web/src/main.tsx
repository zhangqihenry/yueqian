import { StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Link, Outlet, RouterProvider, ScrollRestoration, createBrowserRouter } from 'react-router';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/fraunces/wght.css';
import './styles.css';
import { loadMeta } from './lib/api';
import { lazyWithReload } from './lib/lazy';
import { Toaster } from './components/Toast';
import Home from './pages/Home';
import BatchPage from './pages/Batch';

const Admin = lazyWithReload(() => import('./pages/admin/Admin'));

function Root() {
  useEffect(() => {
    loadMeta()
      .then((meta) => {
        document.title = meta.siteName;
      })
      .catch(() => undefined);
  }, []);
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

function NotFound() {
  return (
    <div className="page page-center">
      <div className="blank">
        <span className="blank-num">404</span>
        <p>页面不存在</p>
        <Link to="/" viewTransition className="btn btn-soft btn-md">
          返回首页
        </Link>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/b/:id', element: <BatchPage /> },
      {
        path: '/admin',
        element: (
          <Suspense fallback={null}>
            <Admin />
          </Suspense>
        ),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
      <Toaster />
    </MotionConfig>
  </StrictMode>,
);
