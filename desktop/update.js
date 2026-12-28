const $ = id => document.getElementById(id);
$('skip').onclick = () => app.skip();
app.on(o => { $('text').textContent = o.text; if (o.part != null) { $('bar').style.visibility = 'visible'; $('part').style.width = Math.round(o.part * 100) + '%'; } if (o.skip) $('skip').style.visibility = 'visible'; if (o.part === 1) $('skip').style.visibility = 'hidden'; });
