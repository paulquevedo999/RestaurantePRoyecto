import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";

//import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./routes/ProtectedRoute";
import "./index.css";
import LoginPage from "./pages/LoginPage";
import Principal from "./pages/Principal";

import Ingreso from "./pages/orden/ingreso";
import Bodega from "./pages/Bodega/Bodegas"
import Reportes from './pages/orden/Reportes'
import Facturas from './pages/orden/Facturas'
import Facturacion from './pages/facturacion/facturacion'
import ReporteFacturacion from './pages/reportes/ReportesFacturacion'
import ReporteGraficas from "./pages/reportes/ReporteGraficas";
import ProductosServicios from "./pages/productos_servicios/ProductosServicios";
import NewOrden from "./pages/ordenes/NewOrden";
import OrdenesServicio from "./pages/ordenes/OrdenesServicio";
import ConfiguracionAgencia from "./pages/configuracion/ConfiguracionAgencia";
import Agencias from "./pages/administracion/Agencias";
import Inventario from "./pages/inventario/Inventario";
import Clientes from "./pages/clientes/Clientes";


ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/login" element={<LoginPage />} />
        

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Principal />
              </ProtectedRoute>
            }
          />
          <Route
  path="/inventario"
  element={
    <ProtectedRoute>
      <Inventario />
    </ProtectedRoute>
  }
/>
          <Route
              path="/agencias"
              element={
                <ProtectedRoute>
                  <Agencias />
                </ProtectedRoute>
              }
            />
            <Route
  path="/clientes"
  element={
    <ProtectedRoute>
      <Clientes />
    </ProtectedRoute>
  }
/>
            <Route
            path="/ingreso"
            element={
              <ProtectedRoute>
                <Ingreso />
              </ProtectedRoute>
            }
          />
           <Route
            path="/configuracionagenciaadmin"
            element={
              <ProtectedRoute>
                <ConfiguracionAgencia />
              </ProtectedRoute>
            }
          />
          <Route
            path="/facturasxautorizar"
            element={
              <ProtectedRoute>
                <Facturas />
              </ProtectedRoute>
            }
          />
          <Route
          
  path="/newOrden"
  element={
    <ProtectedRoute>
      <NewOrden />
    </ProtectedRoute>
  }
/>

<Route
  path="/editarOrden/:id"
  element={
    <ProtectedRoute>
      <NewOrden />
    </ProtectedRoute>
  }
/>

<Route
  path="/ordenesServicio"
  element={
    <ProtectedRoute>
      <OrdenesServicio />
    </ProtectedRoute>
  }
/>
          <Route
            path="/reportefacturacion"
            element={
              <ProtectedRoute>
                <ReporteFacturacion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reporteGraficas"
            element={
              <ProtectedRoute>
                <ReporteGraficas />
              </ProtectedRoute>
            }
          />
          <Route
            path="/facturacion"
            element={
              <ProtectedRoute>
                <Facturacion />
              </ProtectedRoute>
            }
          />
          <Route
           
            path="/productos_services"
            element={
              <ProtectedRoute>
                <ProductosServicios />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reportes"
            element={
              <ProtectedRoute>
                <Reportes />
              </ProtectedRoute>
            }
          />

           <Route
            path="/bodega"
            element={
              <ProtectedRoute>
                <Bodega />
              </ProtectedRoute>
            }
          />


            <Route
            path="/newOrden"
            element={
              <ProtectedRoute>
                <NewOrden />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);

if (
  "serviceWorker" in navigator &&
  process.env.NODE_ENV === "production"
) {
  navigator.serviceWorker
    .register("/sw.js")
    .then(() => {
      console.log("PWA registrada correctamente");
    })
    .catch((error) => {
      console.error("Error al registrar PWA:", error);
    });
}