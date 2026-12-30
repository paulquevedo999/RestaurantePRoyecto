//import { CgAdd } from "react-icons/cg";
import { HiLockClosed } from "react-icons/hi2";


import { useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";


import { MdStorage } from "react-icons/md";
import { SiReadthedocs } from "react-icons/si";
import { RiStockFill } from "react-icons/ri";
import { GiCube } from "react-icons/gi";
import Footer from "../componets/Footer"
import { useNavigate } from "react-router-dom";
import { SiElectronbuilder } from "react-icons/si";


import { FaFileInvoiceDollar } from "react-icons/fa6";


function Principal() {
  const [user, setUser] = useState(null);
   const navigate = useNavigate();

   const cerrarSesion = () => {
    localStorage.removeItem("token");
      navigate("/");
    
  };

  
     const xautorizar = () => {
      navigate("/facturasxautorizar");
    
     
  };



  const bodega = () => {
    navigate("/bodega");
    
     
  };

  const reportes = () => {
      navigate("/reportes");
    
    
  };
   const ingreso = () => {

    navigate("/ingreso");
    
     
  };
  const facturacion = () => {

    navigate("/facturacion");
    
     
  };

   const reporteFacturacion = () => {

    navigate("/reportefacturacion");
    
     
  };

   const reporteGraficas = () => {

    navigate("/reporteGraficas");
    
     
  }


   const prodService = () => {

    navigate("/productos_services");
    
     
  }

   

    const repo_ordenes_servicio = () => {

    navigate("/ordenesServicio");
    
     
  }

   const admin_agencia = () => {

    navigate("/configuracionagenciaadmin");
    
     
  }
     const administraciong = () => {

    navigate("/agencias");
    
     
  }



 const inventarios = () => {
  navigate("/inventario");
 }
 
 const cli = () => {
  navigate("/clientes");
 }





  

  

  




  

  




 
   
   





useEffect(() => {

  const cargarDatos = () => {

    const token = localStorage.getItem("token");
   
    
    
    // No existe token
    if (!token) {
      navigate("/login");
      return;
    }
    else{
      setUser(jwtDecode(token))
      // console.log(user)
      console.log('')


    }

    try {

      const decoded = jwtDecode(token);
     
      
      if (decoded?.expiredAt && decoded.expiredAt * 1000 < Date.now()) {

       

        localStorage.removeItem("token");
        navigate("/login");
        return;
      }

      // Token válido
      setUser(decoded);

    } catch (error) {

    

      localStorage.removeItem("token");
      navigate("/login");
    }
  };

  cargarDatos();

}, [navigate]);


  

  return (

   <div className="flex min-h-screen flex-col bg-[#f1f5f9] text-slate-800">

  {/* BARRA SUPERIOR */}
  <nav className="bg-[#142234] text-white">
    <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6">

      <div className="flex items-center gap-3">
        <GiCube className="text-3xl text-slate-300" />
        <span className="text-lg font-bold">QSoft</span>
      </div>

      <button
        type="button"
        onClick={() => cerrarSesion()}
        className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-white/10"
      >
        <HiLockClosed />
        Cerrar sesión
      </button>

    </div>
  </nav>

  {/* CONTENIDO PRINCIPAL */}
  <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-5 p-4 sm:p-6">

    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
      Menú principal
    </h1>

    {/* Se reutilizan los iconos existentes para evitar nuevos imports. */}
    {[
      {
        titulo: "Ventas y operaciones",
        color: "bg-teal-100 text-teal-700",
        opciones: [
          {
            nombre: "Facturación electrónica",
            icono: FaFileInvoiceDollar,
            accion: facturacion,
          },
          {
            nombre: "Órdenes de servicio",
            icono: SiReadthedocs,
            accion: repo_ordenes_servicio,
          },
          {
            nombre: "Clientes y proveedores",
            icono: SiElectronbuilder,
            accion: cli,
          },
          {
            nombre: "Productos y servicios",
            icono: GiCube,
            accion: prodService,
          },
        ],
      },
      {
        titulo: "Control de inventario",
        color: "bg-blue-100 text-blue-700",
        opciones: [
          {
            nombre: "Artículos e inventarios",
            icono: GiCube,
            accion: inventarios,
          },
          {
            nombre: "Administración de bodegas",
            icono: MdStorage,
            accion: bodega,
          },
          {
            nombre: "Ajuste por ingresos",
            icono: RiStockFill,
            accion: ingreso,
          },
        ],
      },
      {
        titulo: "Reportes y comprobantes",
        color: "bg-amber-100 text-amber-700",
        opciones: [
          {
            nombre: "Facturas electrónicas por autorizar",
            icono: FaFileInvoiceDollar,
            accion: xautorizar,
          },
          {
            nombre: "Reporte de facturación",
            icono: SiReadthedocs,
            accion: reporteFacturacion,
          },
          {
            nombre: "Reporte de gráficas",
            icono: RiStockFill,
            accion: reporteGraficas,
          },
          {
            nombre: "Reportes generales",
            icono: SiReadthedocs,
            accion: reportes,
          },
        ],
      },
      {
        titulo: "Configuración",
        color: "bg-slate-200 text-slate-700",
        opciones: [
          {
            nombre: "Configurar agencia",
            icono: SiElectronbuilder,
            accion: admin_agencia,
          },
          {
            nombre: "Administración de agencias",
            icono: MdStorage,
            accion: administraciong,
          },
        ],
      },
    ].map((grupo) => (

      <section key={grupo.titulo} className="space-y-2">

        {/* TÍTULO DE LA SECCIÓN */}
        <h2 className="text-sm font-semibold text-slate-600">
          {grupo.titulo}
        </h2>

        {/* CUADRÍCULA RESPONSIVE */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">

          {grupo.opciones.map((opcion) => {

            const Icono = opcion.icono;

            return (

              <button
                key={opcion.nombre}
                type="button"
                onClick={() => opcion.accion()}
                className="
                  group
                  flex
                  min-h-[58px]
                  w-full
                  items-center
                  gap-3
                  rounded-lg
                  border
                  border-slate-200
                  bg-white
                  px-3
                  py-2
                  text-left
                  transition-all
                  duration-200
                  hover:border-teal-500
                  hover:bg-teal-50/30
                  hover:shadow-sm
                  focus:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-teal-600
                "
              >

                {/* ICONO */}
                <div
                  className={`
                    flex
                    h-10
                    w-10
                    shrink-0
                    items-center
                    justify-center
                    rounded-lg
                    ${grupo.color}
                  `}
                >
                  <Icono className="text-xl" />
                </div>

                {/* NOMBRE DEL MÓDULO */}
                <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-700 group-hover:text-teal-800">
                  {opcion.nombre}
                </span>

                {/* FLECHA DE NAVEGACIÓN */}
                <span className="text-xl text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-700">
                  ›
                </span>

              </button>

            );

          })}

        </div>

      </section>

    ))}

  </main>

  {/* FOOTER ORIGINAL */}
  <Footer
    className="w-full bg-[#142234] text-white"
    empresa={
      (user?.usuarioNombreComercial || "") +
      " / RUC: " +
      (user?.usuarioAgenciaruc || "")
    }
    sistema="PRODUCCIÓN"
    version="1.0"
    usuario={
      (user?.usuarioname || "") +
      " " +
      (user?.usuarioapellido || "")
    }
  />

</div>

    
  );
}

export default Principal;