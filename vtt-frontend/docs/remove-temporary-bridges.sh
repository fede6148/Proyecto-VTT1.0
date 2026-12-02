# Ejecutar desde vtt-frontend si ya corregiste imports y Vite levanta bien.
# Borra puentes temporales creados en la fase anterior.

rm -f src/components/table/RightPanel.jsx
rm -f src/components/table/InitiativeTracker.jsx
rm -f src/components/table/TokenPanel.jsx
rm -f src/components/table/Toolbar.jsx

echo "Puentes temporales eliminados."
